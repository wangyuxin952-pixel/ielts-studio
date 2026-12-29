import { day, offset } from './model.ts'
import { attemptsOf, papers, isBook, isGeneral, type Paper, type PracticeData } from './papers.ts'
import { drills, unitFor } from './dailyBank.ts'
import { examSets, activeExam } from './exam.ts'
import { idsFor, sourceId, observations, findPaper, breakdown, skillOf } from './review.ts'
import { questionRange } from './paperGrading.ts'

export type Subject = 'reading' | 'listening'
export type Ready = { read: Set<string>; parts: Set<string> }
export const noFiles: Ready = { read: new Set(), parts: new Set() }
export type DailyChoice = {
  paper: Paper
  part: number
  ids: number[]
  url: string
  seen: boolean
  skills: string[]
  origin: string
}

export const reservedSets = examSets.filter((x) => !x.missing.length)
export const defaultReserved = reservedSets.map((x) => x.id)
export function reserves(data: PracticeData): string[] {
  return Array.isArray(data.reservedPapers) ? data.reservedPapers : defaultReserved
}

export const camListening = papers.filter((p) => isBook(p.doc) && p.kind === 'listening')
export function sectionIds(p: Paper, part: number) {
  const full = camListening.find((paper) => paper.id === p.id)
  if (!full || p.kind !== 'listening' || !Number.isInteger(part) || part < 1 || part > 4) return []
  const ids = questionRange(part * 10 - 9, part * 10)
  // A saved copy may still contain forty numbers from an older, incomplete scan.
  const available = idsFor(full)
  const requested = idsFor(p)
  return ids.every((n) => available.includes(n) && requested.includes(n)) ? ids : []
}

// Official passages use first/last instead of explicit questionIds. Derive the
// skills from the same index used to classify answers in the review screen.
export const readingPool = papers.flatMap((p) => {
  if (p.kind !== 'reading' || p.group !== '分篇练习' || isGeneral(p) || p.minutes !== 20) return []
  const part = Number(p.id.at(-1))
  const ids = idsFor(p)
  if (!ids.length || ids.some((n, i) => n !== ids[0] + i)) return []
  const skills = [...new Set(ids.map((n) => skillOf(p, n)))]
  return [{ ...p, part, skills }]
})

function history(data: PracticeData, kind: Subject) {
  const used = new Map<string, number>()
  const attempts = attemptsOf(data).filter((a) => findPaper(a.paperId)?.kind === kind)
  for (const a of attempts) {
    const p = findPaper(a.paperId)!
    // A full sitting, a single passage and a question-type drill share the
    // underlying source numbers. A listening section never consumes its siblings.
    const ids = a.questionIds ?? (a.section && isBook(p.doc) ? sectionIds(p, a.section) : idsFor(p))
    for (const n of ids) {
      const key = sourceId(p) + ':' + n
      used.set(key, Math.max(used.get(key) ?? 0, a.done ?? a.started))
    }
  }
  const last = attempts.filter((a) => a.done && !a.retry).sort((a, b) => b.done! - a.done!)[0]
  return { used, last }
}

function choices(data: PracticeData, kind: Subject, files: Ready, used: Map<string, number>) {
  const list: DailyChoice[] = []
  function add(p: Paper, url: string) {
    const part = p.part!
    const ids = idsFor(p)
    const seen = ids.some((n) => used.has(sourceId(p) + ':' + n))
    const origin = p.doc === 'original' ? '原创仿真题' : isBook(p.doc) ? '剑桥真题' : '官方样题'
    const skills = kind === 'listening' ? ['Part ' + part] : p.skills || []
    list.push({ paper: p, part, ids, url, seen, skills, origin })
  }
  for (const p of drills) {
    if (p.kind === kind) add(p, kind + '/daily/start-' + p.id)
  }
  const reserved = new Set([...reserves(data), activeExam(data)?.setId])
  if (kind === 'reading') {
    for (const p of readingPool) {
      if (!files.read.has(p.doc) && !files.read.has(p.id)) continue
      if (isBook(p.doc) && reserved.has(sourceId(p).slice(0, -2))) continue
      add(p, kind + '/papers/start-' + p.id)
    }
  } else {
    for (const p of camListening) {
      if (reserved.has(p.id.slice(0, -2))) continue
      for (const part of [1, 2, 3, 4]) {
        if (!files.parts.has(p.id + ':' + part)) continue
        const ids = sectionIds(p, part)
        if (!ids.length) continue
        // Keep the full paper intact for mock exams. Persist the part as
        // attempt.section and its ten original numbers as attempt.questionIds.
        add(
          {
            ...p,
            part,
            first: ids[0],
            last: ids.at(-1),
            questionIds: ids,
            group: '分节练习 · Part ' + part,
            minutes: undefined,
          },
          kind + '/daily/start-' + p.id + '/p' + part
        )
      }
    }
  }
  return list
}

export function inventory(data: PracticeData, kind: Subject, files: Ready) {
  return choices(data, kind, files, history(data, kind).used)
}

const skillName = (name: string) => (name === '流程图填空' ? '流程填空' : name)

export function dailyPick(data: PracticeData, kind: Subject, files: Ready) {
  const { used, last } = history(data, kind)
  const pool = choices(data, kind, files, used)
  const now = Date.now()
  const since = offset(-13, now)
  // observations establishes first exposure across the entire history, before
  // the date filter, so an old question cannot become a fresh first answer.
  const recent = observations(data)
    .filter((r) => r.kind === kind && r.mode === 'standard' && r.first && day(r.at) >= since && r.at <= now)
    .map((r) => ({ ...r, skill: skillName(r.skill) }))
  const weak = breakdown(recent, kind).find(
    (g) => g.total >= 5 && g.correct < g.total && g.label !== '未分类'
  )
  const matches = (x: DailyChoice) => !!weak && x.skills.some((s) => skillName(s) === weak.label)
  const wasOriginal = !!last && !!unitFor(last.paperId)
  const previous =
    last?.section ??
    unitFor(last?.paperId)?.part ??
    readingPool.find((p) => p.id === last?.paperId)?.part ??
    0
  const count = kind === 'reading' ? 3 : 4
  const distance = (x: DailyChoice) => (x.part + count - 1 - previous) % count
  const alternate = (x: DailyChoice) => (x.paper.doc === 'original') !== wasOriginal
  const fresh = pool.filter((x) => !x.seen)
  const options = fresh.length ? fresh : [...pool]
  const lastUsed = (x: DailyChoice) =>
    Math.max(...x.ids.map((n) => used.get(sourceId(x.paper) + ':' + n) ?? 0))
  options.sort(
    (a, b) =>
      (fresh.length ? 0 : lastUsed(a) - lastUsed(b)) ||
      Number(matches(b)) - Number(matches(a)) ||
      Number(alternate(b)) - Number(alternate(a)) ||
      distance(a) - distance(b)
  )
  const selected = options[0]
  const reason = !selected
    ? ''
    : selected.seen
      ? '回顾已练内容'
      : weak && matches(selected)
        ? weak.label + ' · 近 14 天首答 ' + weak.correct + '/' + weak.total
        : '未做过 · 按考试顺序练习'
  return { selected, reason, pool, weak }
}
