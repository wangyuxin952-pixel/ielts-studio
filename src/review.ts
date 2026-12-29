import { day, offset } from './model.ts'
import {
  attemptsOf,
  allPapers,
  indexedBook,
  type Paper,
  type PaperAttempt,
  type PracticeData,
  type Skill,
} from './papers.ts'
import { entries, unitFor } from './dailyBank.ts'
import { questionRange } from './paperGrading.ts'
import { listening, reading, type Lesson, type Question } from './lessons.ts'

const all = [...reading, ...listening]
const paperMap = new Map(allPapers.map((p) => [p.id, p]))
export const sourceId = (paper: Paper) => (paper.doc === 'rtext' ? 'r-full' : paper.keyId || paper.id)
export const findPaper = (id: string) => paperMap.get(id)
export const objective = (p: Paper) => p.kind === 'reading' || p.kind === 'listening'
export const idsFor = (p: Paper) => p.questionIds || (p.first && p.last ? questionRange(p.first, p.last) : [])

// Earlier Cambridge 8 submissions counted the original forty. Never rescore them against a shorter scan.
export function attemptPaper(p: Paper, a: PaperAttempt): Paper {
  const ids =
    a.questionIds ??
    (p.doc === 'c8' && objective(p) && (!p.keyId || p.keyId === p.id) ? questionRange(1, 40) : undefined)
  if (!ids?.length) return p
  return {
    ...p,
    questionIds: ids,
    first: ids[0],
    last: ids.at(-1),
    ...(a.section ? { group: '分节练习 · Part ' + a.section, part: a.section } : {}),
    ...(a.retry ? { group: '错题重练', minutes: undefined } : {}),
  }
}
export function verdict(a: PaperAttempt, n: number) {
  const mark = a.values.overrides?.[n] ?? a.values.marks?.[n]
  if (typeof mark === 'boolean') return mark
  if (a.wrong?.includes(n)) return false
  if (a.total != null && a.score != null && a.wrong && a.total === a.wrong.length + a.score) return true
}
export function statusOf(a: PaperAttempt) {
  if (!a.done) return '进行中'
  const paper = findPaper(a.paperId)
  if (!paper || !objective(paper)) return '已完成'
  const ids = idsFor(attemptPaper(paper, a))
  const count = ids.filter((n) => verdict(a, n) !== undefined).length
  return count === ids.length ? '已判分' : count ? '部分核对' : '待核对'
}
export const normDaily = (s = '') =>
  s
    .trim()
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/(\d)\.(\d\d)$/, '$1:$2')
    .replace(/[.,?!]/g, '')
    .replace(/\s+/g, ' ')
export const dailyRight = (value: string | undefined, q: Question) => {
  const a = normDaily(value)
  if (q.answer === '6:15') return /^(?:0?6|18):?15(?:\s*pm)?$/.test(a) || a === 'six fifteen'
  if (q.answer === '45') return ['45', '£45', 'forty-five', 'forty five'].includes(a)
  return a === normDaily(q.answer)
}
type Row = {
  root: string
  kind: 'listening' | 'reading'
  n: number
  skill: string
  reason: string
  at: number
  correct: boolean
  attempt?: string
  lesson?: Lesson
  group: number[]
  paper?: Paper
  section: string
  first: boolean
  mode: 'standard' | 'assisted' | 'warmup' | 'retry'
}
const groups: Record<string, number[][]> = {
  'c8-1-l': [
    [16, 17, 18],
    [19, 20],
    [25, 26, 27],
  ],
  'c8-1-r': [[34, 35]],
  'c8-2-r': [[18, 19]],
  'c8-3-l': [[9, 10]],
  'c8-3-r': [
    [14, 15, 16, 17, 18],
    [33, 34],
  ],
  'c8-4-l': [
    [21, 22],
    [23, 24],
  ],
  'c9-1-l': [[19, 20]],
  'c9-2-r': [[11, 12]],
  'c9-3-r': [[18, 19, 20, 21, 22]],
  'c9-4-l': [[5, 6]],
  'c10-1-l': [[11, 12]],
  'c10-2-l': [
    [21, 22],
    [23, 24],
  ],
  'c10-3-l': [[11, 12]],
  'c10-4-l': [
    [21, 22],
    [23, 24],
  ],
  'r-full': [
    [19, 20],
    [21, 22],
    [24, 25],
    [38, 39],
  ],
  'l-full': [
    [25, 26],
    [39, 40],
  ],
  'l-s1': [[6, 7]],
  'l-s3': [
    [11, 12],
    [13, 14],
    [15, 16],
  ],
  'r-s7': [
    [1, 2],
    [3, 4],
  ],
}
export function groupFor(root: string, n: number, saved?: number[][]) {
  return (
    groups[root]?.find((g) => g.includes(n)) ||
    (Array.isArray(saved) && saved.find((g) => Array.isArray(g) && g.includes(n))) || [n]
  )
}
const readingTypes: [number, string][] = [
  [6, '判断题'],
  [10, '笔记填空'],
  [13, '简答题'],
  [18, '观点判断'],
  [22, '多项选择'],
  [26, '摘要填空'],
  [33, '单项选择'],
  [37, '信息匹配'],
  [39, '多项选择'],
  [40, '单项选择'],
]
export function skillOf(p: Paper, n: number) {
  if (p.kind === 'listening') return 'Part ' + (p.part || Math.ceil(n / 10))
  const unit = unitFor(p.id)
  if (unit) return entries(unit)[n - 1]?.g.type || '未分类'
  if (p.doc === 'rtext') return readingTypes.find(([end]) => n <= end)?.[1] || '未分类'
  return indexedBook(p.doc)?.block(p, n)?.type || (p.group === '题型专项' ? p.title : '未分类')
}
export function observations(data: PracticeData) {
  const rows: Row[] = []
  for (const a of attemptsOf(data)) {
    const original = findPaper(a.paperId)
    if (!a.done || !original || !objective(original)) continue
    const p = attemptPaper(original, a),
      root = sourceId(p),
      paper = findPaper(root) || p
    const allowed = new Set(idsFor(paper))
    for (const n of idsFor(p)) {
      if (!allowed.has(n)) continue
      const correct = verdict(a, n)
      if (correct === undefined) continue
      const section =
        (unitFor(p.id)?.kind === 'reading' ? p.part : undefined) ||
        indexedBook(p.doc)?.block(p, n)?.passage ||
        (p.doc === 'rtext' ? (n <= 13 ? 1 : n <= 26 ? 2 : 3) : 0)
      rows.push({
        root,
        kind: p.kind as Row['kind'],
        paper,
        n,
        section: section ? '第 ' + section + ' 篇' : '',
        skill: skillOf(p, n),
        reason: a.values.reasons?.[n] || '',
        at: a.done,
        mode: a.retry ? 'retry' : a.mode === 'study' || a.interrupted ? 'assisted' : 'standard',
        correct,
        attempt: a.id,
        group: groupFor(root, n, a.values.groups),
        first: false,
      })
    }
  }
  for (const log of data.logs || []) {
    if (!log.answers || !Array.isArray(log.lessons)) continue
    for (const lesson of all.filter((l) => log.lessons.includes(l.id)))
      lesson.qs.forEach((q, i) => {
        const key = lesson.id + '-' + i
        if (log.filter && log.filter !== q.type && log.filter !== '@' + key) return
        if (!log.filter && lesson.id === 'r4' && i >= 5 && log.total === (log.lessons.length === 2 ? 9 : 5))
          return
        rows.push({
          root: lesson.id,
          kind: lesson.id.startsWith('l') ? 'listening' : 'reading',
          lesson,
          mode: log.filter?.startsWith('@') ? 'retry' : 'warmup',
          n: i + 1,
          skill: q.type,
          section: '',
          reason: log.reasons?.[key] || '',
          at: log.at,
          correct: dailyRight(log.answers[key], q),
          group: [i + 1],
          first: false,
        })
      })
  }
  const seen = new Set<string>()
  rows.sort((a, b) => a.at - b.at || String(a.attempt).localeCompare(String(b.attempt)))
  for (const row of rows) {
    const k = row.root + ':' + row.n
    row.first = !seen.has(k)
    seen.add(k)
  }
  return rows
}

export type Mistake = Row & {
  key: string
  errors: number
  stage: number
  due: string
  lastError: number
  mastered: boolean
}
export const intervals = [1, 3, 7, 14]
export function mistakes(rows: Row[]) {
  const entries = new Map<string, Mistake>()
  for (const row of rows) {
    const key = row.root + ':' + row.n,
      old = entries.get(key)
    if (!row.correct) {
      entries.set(key, {
        ...row,
        key,
        reason: row.reason || old?.reason || '',
        errors: (old?.errors ?? 0) + 1,
        stage: 0,
        due: day(row.at),
        lastError: row.at,
        mastered: false,
      })
    } else if (old && !old.mastered && day(row.at) >= old.due) {
      old.mastered = old.stage === intervals.length
      if (!old.mastered) old.due = offset(intervals[old.stage++], row.at)
    }
  }
  return [...entries.values()].sort(
    (a, b) =>
      Number(a.mastered) - Number(b.mastered) ||
      a.due.localeCompare(b.due) ||
      b.errors - a.errors ||
      b.at - a.at
  )
}

export function retryIds(items: Mistake[]) {
  const p = items[0]?.paper
  if (!p) return []
  const valid = new Set(idsFor(p))
  return [
    ...new Set(
      items.filter((x) => x.paper?.id === p.id && x.group.every((n) => valid.has(n))).flatMap((x) => x.group)
    ),
  ].sort((a, b) => a - b)
}
export const kindLabel: Record<Skill, string> = {
  reading: '阅读',
  listening: '听力',
  speaking: '口语',
  writing: '写作',
}
export function breakdown(rows: Row[], kind: Row['kind']) {
  const groups = new Map<
    string,
    { label: string; total: number; correct: number; again: number; hits: number }
  >()
  for (const r of rows.filter((r) => r.kind === kind)) {
    const g = groups.get(r.skill) ?? { label: r.skill, total: 0, correct: 0, again: 0, hits: 0 }
    if (r.first) {
      g.total++
      g.correct += Number(r.correct)
    } else {
      g.again++
      g.hits += Number(r.correct)
    }
    groups.set(r.skill, g)
  }
  return [...groups.values()].sort(
    (a, b) =>
      (a.total >= 5 ? a.correct / a.total : 2) - (b.total >= 5 ? b.correct / b.total : 2) || b.total - a.total
  )
}
