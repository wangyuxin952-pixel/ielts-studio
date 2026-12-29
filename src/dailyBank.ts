import { dailyReading } from './dailyReading.ts'
import { dailyListening } from './dailyListening.ts'
import { markAnswers, gradeStats, selectAnswers, type AnswerKey, type Responses } from './paperGrading.ts'
import type { DailyUnit, TaskGroup, TaskQuestion } from './dailyTypes.ts'
import type { Paper } from './papers.ts'

// These ids are immutable. A new edition with changed order or keys gets new ids.
export const units = [...dailyReading, ...dailyListening]
const unitsById = new Map(units.map((u) => [u.id, u]))
export const unitFor = (id: string) => unitsById.get(id)
export const partName = (u: DailyUnit) => (u.kind === 'reading' ? 'Passage ' : 'Part ') + u.part
export type TaskEntry = { n: number; q: TaskQuestion; g: TaskGroup; index: number; group: number[] }
export function entries(u: DailyUnit): TaskEntry[] {
  let n = 0
  return u.groups.flatMap((g, index) => {
    const ids = g.qs.map(() => ++n)
    return g.qs.map((q, i) => ({ q, n: ids[i], g, index, group: g.unordered ? ids : [ids[i]] }))
  })
}
export function optionPairs(g: TaskGroup, q: TaskQuestion) {
  const opts = q.choices || g.options || g.labels || []
  return opts.map((text, i) => ({
    label: (q.choices ? undefined : g.labels?.[i]) || String.fromCharCode(65 + i),
    text,
  }))
}
export const drills: Paper[] = units.map((u) => ({
  id: u.id,
  doc: 'original',
  title: u.title,
  kind: u.kind,
  group: '原创仿真 · ' + partName(u),
  source: '原创仿真题',
  topic: u.topic,
  part: u.part,
  first: 1,
  last: entries(u).length,
  minutes: u.kind === 'reading' ? 20 : 8,
  skills: [...new Set(u.groups.map((g) => g.type))],
}))

export function validLength(text: string, g: TaskGroup) {
  if (g.limit === undefined) return true
  const tokens = text.normalize('NFKC').trim().split(/\s+/).filter(Boolean)
  const nums = tokens.filter((w) => /^[£$€]?\d+(?:[.,:/-]\d+)*(?:st|nd|rd|th|%|am|pm)?$/i.test(w))
  return nums.length <= (g.numbers ? 1 : 0) && tokens.length - nums.length <= g.limit
}
export function gradeDaily(u: DailyUnit, ids: number[], answers: Responses) {
  const key: AnswerKey = {},
    responses: Responses = {},
    groups: number[][] = []
  const over: number[] = []
  for (const { n, q, g, group } of entries(u)) {
    key[n] = { ids: group, accepted: [q.answer, ...(q.alternatives || [])] }
    if (group.length > 1 && n === group[0] && ids.includes(n)) groups.push(group)
    if (!validLength(answers[n] || '', g)) {
      over.push(n)
      continue
    }
    responses[n] = answers[n] || ''
  }
  const used = selectAnswers(key, ids)
  if (!used || !ids.length || new Set(ids).size !== ids.length) return
  const marks = markAnswers(used, responses)
  const { total, correct, wrong } = gradeStats(ids, marks)
  return { total, score: correct, wrong, marks, groups, over }
}
