import type { Paper } from './papers.ts'
import { access, audioScope, localAudio, type AudioKey } from './listeningLocal.ts'

export type Slice = { track: number; start: number; end: number }
export type Boundaries = Record<number, Slice>
type Config = { revision: string; source?: string; parts: Boundaries; lengths: number[] }

export const numbers = [1, 2, 3, 4]
export const identity = (files: File[]) => JSON.stringify(files.map((f) => [f.name, f.size, f.lastModified]))
export function completePart(paper: Paper, part: number) {
  return (
    paper.kind === 'listening' &&
    numbers.includes(part) &&
    Array.from({ length: 10 }, (_, i) => (part - 1) * 10 + i + 1).every((n) =>
      paper.questionIds ? paper.questionIds.includes(n) : n >= (paper.first ?? 1) && n <= (paper.last ?? 40)
    )
  )
}

// Accept seconds or a minute:second pair. Reject empty, overflow and ambiguous values.
export function timeInput(text: string) {
  const value = text.trim().replace('：', ':').replace('。', '.')
  if (!/^(?:\d+:\d{1,2}|\d+)(?:\.\d{1,3})?$/.test(value)) return NaN
  const [minutes, seconds] = value.split(':').map(Number)
  if (seconds === undefined) return minutes
  return seconds < 60 ? minutes * 60 + seconds : NaN
}

export function timeText(s: number) {
  if (!Number.isFinite(s)) return ''
  const ms = Math.round(s * 1000)
  return (
    String(Math.floor(ms / 60000)).padStart(2, '0') +
    ':' +
    String(Math.floor((ms % 60000) / 1000)).padStart(2, '0') +
    (ms % 1000
      ? '.' +
        String(ms % 1000)
          .padStart(3, '0')
          .replace(/0+$/, '')
      : '')
  )
}
export function validSlice(s: Slice | undefined, lengths: number[]) {
  return (
    !!s &&
    Number.isInteger(s.track) &&
    s.track >= 0 &&
    s.track < lengths.length &&
    Number.isFinite(s.start) &&
    Number.isFinite(s.end) &&
    s.start >= 0 &&
    s.end - s.start >= 1 &&
    s.end <= lengths[s.track] + 0.001
  )
}
export function overlap(a: Slice, b: Slice) {
  return a.track === b.track && a.start < b.end && b.start < a.end
}
export function validation(parts: Boundaries, lengths: number[]) {
  for (const n of numbers) {
    const value = parts[n]
    if (!value) continue
    if (!validSlice(value, lengths))
      return 'Part ' + n + ' 的时间无效，请用分:秒或秒数，结束点须晚于起点至少 1 秒且不能超过音轨时长。'
    const conflict = numbers.find((k) => k < n && parts[k] && overlap(value, parts[k]))
    if (conflict) return 'Part ' + conflict + ' 与 Part ' + n + ' 在同一音轨上重叠，请调整时间范围。'
  }
  return ''
}

export async function readConfig(scope: AudioKey, files: File[]): Promise<Config> {
  const row = await access<Config | undefined>(false, (store) => store.get([...scope, 'sections']))
  if (row && row.source === identity(files)) return row
  return { revision: row?.revision || '', parts: {}, lengths: [] }
}
export async function saveConfig(
  scope: AudioKey,
  paper: Paper,
  files: File[],
  revision: string,
  parts: Boundaries,
  lengths: number[]
) {
  const error = validation(parts, lengths)
  if (error) throw new Error(error)
  const next = { parts, lengths, source: identity(files), revision: Date.now() + '-' + Math.random() }
  const id = [...scope, 'sections']
  let saved = false
  await access(true, (store) => {
    const read = store.get(id)
    read.onsuccess = () => {
      if ((read.result?.revision || '') !== revision) return
      const current = store.get(scope)
      current.onsuccess = () => {
        if (!current.result?.length || identity(current.result) !== next.source) return
        store.put(next, id)
        saved = true
      }
    }
    return read
  })
  if (!saved) throw new Error('本套录音或分节已变化，请重新打开设置。')
  window.dispatchEvent(
    new CustomEvent('paperfiles', {
      detail: { owner: scope[1], doc: paper.doc, audioOnly: true, sectionOnly: true, paperId: paper.id },
    })
  )
  return next
}

export function confirmedParts(paper: Paper, parts: Boundaries, lengths: number[]): number[] {
  if (!lengths.every((n) => Number.isFinite(n) && n > 0) || validation(parts, lengths)) return []
  return numbers.filter((n) => completePart(paper, n) && validSlice(parts[n], lengths))
}

export async function readyParts(owner: string, paper: Paper): Promise<number[]> {
  if (paper.kind !== 'listening') return []
  try {
    const scope = audioScope(owner, paper.id)
    const files = await localAudio(scope)
    if (!files.length) return []
    const { parts, lengths } = await readConfig(scope, files)
    // Confirmed mappings were decoder-checked when saved. Preflight rechecks
    // playability before starting a timed attempt; a list refresh never plays sound.
    if (!lengths || lengths.length !== files.length || files.some((f) => !f.size)) return []
    return confirmedParts(paper, parts, lengths)
  } catch {
    return []
  }
}
