import type { Word, Attempt, Library, SessionConfig, Mode } from './types.ts'
export const libraries: Library[] = ['system', 'mine']
export const libraryNames = { system: '系统单词库', mine: '我的单词库' }
export const modeNames: Record<Mode, string> = {
  card: '回忆词义',
  meaning: '英译中',
  english: '中译英',
  spell: '单词拼写',
  listen: '听音写词',
  cloze: '语境填空',
  synonym: '同义替换',
  mixed: '混合练习',
}
export const taskNames = {
  system: '系统新词',
  mine: '个人新词',
  listening: '听力精练',
  reading: '学术阅读',
  writing: '写作训练',
  speaking: '口语训练',
  mock: '模拟考试',
}
export type Task = keyof typeof taskNames
export const taskList = Object.keys(taskNames) as Task[]
export type Plan = {
  name: string
  system: number
  mine: number
  group: number
  order: Task[]
  paused: Task[]
  accent: string
  level: number
  band: string
  minutes?: number
  examDate?: string
  targets?: Partial<Record<'reading' | 'listening' | 'speaking' | 'writing', string>>
}
export type Resume = Omit<SessionConfig, 'words' | 'pool'> & { ids: string[] }
type Entry = Word & { changed: number; removed?: boolean }
export type Report = {
  id: string
  at: number
  library: Library
  mode: Mode
  kind: SessionConfig['kind']
  total: number
  hits: number
  wrong: string[]
}
export type State = {
  v: 1
  mine: Record<string, Entry>
  history: Attempt[]
  reports: Report[]
  plan: Plan
  practice: Record<string, any>
  clocks: Record<string, number>
  time: Record<string, number>
  resume: Record<string, Resume | null>
}
export const empty = (): State => ({
  v: 1,
  mine: {},
  history: [],
  reports: [],
  practice: {},
  clocks: {},
  time: {},
  resume: {},
  plan: {
    name: '',
    system: 20,
    mine: 10,
    group: 10,
    order: [...taskList],
    paused: ['writing', 'speaking', 'mock'],
    accent: 'en-GB',
    level: 0,
    band: '7.0',
  },
})
export const uid = () =>
  crypto.randomUUID?.() ||
  Array.from(crypto.getRandomValues(new Uint32Array(4)), (x) => x.toString(16)).join('')
export const norm = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase()
export const day = (time = Date.now()) => {
  const d = new Date(time)
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-')
}
export function offset(n: number, time = Date.now()) {
  const d = new Date(time)
  d.setDate(d.getDate() + n)
  return day(+d)
}
export function validate(x: any): x is State {
  if (
    !x ||
    x.v !== 1 ||
    !Array.isArray(x.history) ||
    !Array.isArray(x.reports) ||
    !x.mine ||
    !x.plan ||
    !x.practice ||
    !x.resume ||
    !x.clocks ||
    !x.time
  )
    return false
  if (
    !Array.isArray(x.plan.order) ||
    !Array.isArray(x.plan.paused) ||
    !x.plan.order.every((k: Task) => taskList.includes(k)) ||
    typeof x.plan.name !== 'string'
  )
    return false
  if (
    !['mine', 'system', 'group'].every(
      (k) => Number.isInteger(x.plan[k]) && x.plan[k] >= 0 && x.plan[k] <= 500
    )
  )
    return false
  if (
    !Object.values(x.mine).every(
      (w: any) =>
        w &&
        typeof w.word === 'string' &&
        typeof w.zh === 'string' &&
        typeof w.id === 'string' &&
        Number.isFinite(w.changed)
    )
  )
    return false
  if (
    !x.history.every(
      (a: any) =>
        a &&
        libraries.includes(a.library) &&
        typeof a.id === 'string' &&
        Number.isFinite(a.at) &&
        Object.hasOwn(modeNames, a.mode)
    )
  )
    return false
  if (
    !x.reports.every(
      (a: any) => a && libraries.includes(a.library) && typeof a.id === 'string' && Array.isArray(a.wrong)
    )
  )
    return false
  if (
    ![5, 10, 15, 20].includes(x.plan.group) ||
    typeof x.plan.band !== 'string' ||
    !['en-US', 'en-GB'].includes(x.plan.accent)
  )
    return false
  if (!x.history.every((a: any) => typeof a.wordId === 'string' && typeof a.correct === 'boolean'))
    return false
  if (!Object.values(x.time).every(Number.isFinite) || !Object.values(x.clocks).every(Number.isFinite))
    return false
  if (
    !Object.entries(x.resume).every(
      ([k, item]: [string, any]) =>
        !item || (k === item.library && Array.isArray(item.ids) && typeof item.id === 'string')
    )
  )
    return false
  if (
    x.practice.removedNotes &&
    (!Array.isArray(x.practice.removedNotes) || !x.practice.removedNotes.every(Number.isFinite))
  )
    return false
  if (
    !['logs', 'versions', 'notes'].every(
      (k) =>
        x.practice[k] == null ||
        (Array.isArray(x.practice[k]) && x.practice[k].every((l: any) => l && Number.isFinite(l.at)))
    )
  )
    return false
  return !/"(?:__proto__|constructor|prototype)"\s*:/.test(JSON.stringify(x))
}
export function merge(a: State, b: State): State {
  const unique = <T extends { id: string; at: number }>(first: T[], second: T[]) =>
    Array.from(new Map([...first, ...second].map((x) => [x.id, x])).values()).sort(
      (x, y) => x.at - y.at || x.id.localeCompare(y.id)
    )
  const next: State = {
    ...a,
    mine: { ...a.mine },
    history: unique(a.history, b.history),
    reports: unique(a.reports, b.reports),
    practice: { ...a.practice },
    time: { ...a.time },
    clocks: { ...a.clocks },
    resume: { ...a.resume },
  }
  for (const [id, w] of Object.entries(b.mine)) if ((a.mine[id]?.changed || 0) < w.changed) next.mine[id] = w
  for (const [k, v] of Object.entries(b.time)) next.time[k] = Math.max(v, next.time[k] || 0)
  for (const [k, v] of Object.entries(b.clocks)) {
    // Submission is final even if another offline tab saves its draft later.
    const field = k.slice(2)
    if (
      (k.startsWith('p:paperAttempt:') || k.startsWith('p:exam:')) &&
      !!a.practice[field]?.done !== !!b.practice[field]?.done
    ) {
      if (b.practice[field]?.done) next.practice[field] = b.practice[field]
      next.clocks[k] = Math.max(v, a.clocks[k] || 0)
      continue
    }
    if (v <= (a.clocks[k] || 0)) continue
    next.clocks[k] = v
    if (k === 'plan') next.plan = b.plan
    if (k.startsWith('p:')) next.practice[k.slice(2)] = b.practice[k.slice(2)]
    if (k.startsWith('r:')) next.resume[k.slice(2)] = b.resume[k.slice(2)]
  }
  for (const field of ['logs', 'notes', 'versions']) {
    if (!a.practice[field] || !b.practice[field]) continue
    const [older, newer] = (a.clocks['p:' + field] || 0) > (b.clocks['p:' + field] || 0) ? [b, a] : [a, b]
    next.practice[field] = Array.from(
      new Map<number | string, any>(
        [...older.practice[field], ...newer.practice[field]].map(
          (x) => [(field === 'logs' && x.paperAttemptId) || x.at, x] as [number | string, any]
        )
      ).values()
    ).sort((x, y) => y.at - x.at)
  }
  if (a.practice.removedNotes || b.practice.removedNotes) {
    const removed = new Set<number>([...(a.practice.removedNotes || []), ...(b.practice.removedNotes || [])])
    next.practice.removedNotes = [...removed].sort((x, y) => x - y)
    next.practice.notes = (next.practice.notes || []).filter((n: any) => !removed.has(n.at))
  }
  return next
}
export type Progress = {
  first: number
  last: number
  due: string
  rank: number
  errors: number
  ok: boolean
  times: number
  weak: Mode[]
}
export function progress(history: Attempt[]) {
  const byLib: { [k in Library]: Record<string, Progress> } = { system: {}, mine: {} }
  for (const a of history) {
    const dict = byLib[a.library],
      old = dict[a.wordId]
    if (!Object.hasOwn(dict, a.wordId) && Object.hasOwn(Object.prototype, a.wordId)) continue
    const sameDay = old && day(old.last) === day(a.at)
    let rank = old?.rank || 0
    if (!a.correct || a.rating === 0 || a.rating === 1) rank = 0
    else if (!sameDay) rank = Math.min(4, rank + (a.rating === 3 ? 2 : 1))
    const weak = (old?.weak || []).filter((m) => m !== a.mode)
    if (!a.correct) weak.push(a.mode)
    dict[a.wordId] = {
      first: old?.first || a.at,
      last: a.at,
      rank,
      ok: a.correct,
      errors: (old?.errors || 0) + Number(!a.correct),
      times: (old?.times || 0) + 1,
      due: offset([1, 3, 7, 14, 30][rank], a.at),
      weak,
    }
  }
  return byLib
}
export function stats(words: Word[], seen: Record<string, Progress>, today = day()) {
  const studied = words.filter((w) => seen[w.id])
  const due = studied
    .filter((w) => seen[w.id].due <= today)
    .sort((a, b) => seen[a.id].due.localeCompare(seen[b.id].due))
  const fresh = words.filter((w) => !seen[w.id] && !!w.zh.trim())
  const todayNew = studied.filter((w) => day(seen[w.id].first) === today).length
  const todayReview = studied.filter(
    (w) => day(seen[w.id].last) === today && day(seen[w.id].first) !== today
  ).length
  return {
    studied,
    due,
    fresh,
    todayNew,
    todayReview,
    mastered: studied.filter((w) => seen[w.id].rank >= 3 && !seen[w.id].weak.length).length,
  }
}
export const percent = (x: number, y: number) => (y ? Math.round((100 * x) / y) : 0)
export function shuffled<T>(list: T[]) {
  const a = list.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
