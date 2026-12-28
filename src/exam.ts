import { attemptKey, papers, type Paper, type PaperAttempt, type PracticeData } from './papers.ts'
import { idsFor } from './review.ts'
import type { PaperFile } from './pdfFiles'

const minute = 60_000
const labels = ['听力', '阅读', '写作 Task 1', '写作 Task 2']
export type ExamSet = { id: string; title: string; doc: string; parts: Paper[]; missing: string[] }
export const examSets: ExamSet[] = papers
  .filter((p) => /^c\d+-\d+-l$/.test(p.id))
  .map((listening) => {
    const id = listening.id.slice(0, -2)
    const parts = ['l', 'r', 'w1', 'w2'].map((suffix) => papers.find((p) => p.id === id + '-' + suffix)!)
    const missing = labels.filter((_, i) => {
      const paper = parts[i]
      if (!paper?.pages?.length || !paper.answerPages?.length || !paper.minutes) return true
      if (i > 1) return false
      const ids = idsFor(paper)
      return ids.length !== 40 || ids.some((n, j) => n !== j + 1)
    })
    return { id, title: listening.title, doc: listening.doc, parts, missing }
  })

export function examMaterial(set: ExamSet, book?: PaperFile, key?: PaperFile) {
  const ready = !!book?.verified && set.parts.every((p) => p?.pages?.every((n) => n >= 1 && n <= book.count))
  const answers =
    !!key?.verified &&
    set.parts.every(
      (p, i) =>
        p?.answerPages?.every((n) => n >= 1 && n <= key.count) &&
        (i > 1 || idsFor(p).every((n) => !!key.keys?.[p.keyId || p.id]?.[n]?.accepted?.length))
    )
  return { ready, answers }
}

type Base = {
  id: string
  title: string
  setId: string
  started: number
  stage: 'listening' | 'reading' | 'writing'
  deadline: number
  task: 1 | 2
}
export type ExamRun = Base & { drafts: PaperAttempt[]; done?: undefined }
export type ExamResult = Base & { attempts: string[]; done: number }
export const examKey = (id: string) => 'exam:' + id
function runs(data: PracticeData): (ExamRun | ExamResult)[] {
  return Object.keys(data)
    .filter((key) => key.startsWith('exam:') && data[key] && key === examKey(data[key].id))
    .map((key) => data[key])
    .filter(
      (run) =>
        Number.isFinite(run.started) &&
        Number.isFinite(run.deadline) &&
        examSets.some((set) => set.id === run.setId) &&
        (run.done
          ? Array.isArray(run.attempts)
          : Array.isArray(run.drafts) &&
            run.drafts.length === 4 &&
            run.drafts.every((d: PaperAttempt) => d?.examId === run.id && d.values))
    )
    .sort((a, b) => b.started - a.started)
}
export function activeExam(data: PracticeData) {
  return runs(data).find((r): r is ExamRun => r.done === undefined)
}
export function examResults(data: PracticeData) {
  return runs(data).filter((r): r is ExamResult => !!r.done)
}
export function nextExamDeadline(data: PracticeData) {
  return Math.min(...runs(data).map((r) => (r.done ? Infinity : r.deadline)))
}

export function startExam(data: PracticeData, setId: string, id: string, now: number): PracticeData {
  const set = examSets.find((s) => s.id === setId)
  if (!set || set.missing.length || activeExam(data) || data[examKey(id)]) return {}
  const drafts: PaperAttempt[] = set.parts.map((p, i) => {
    const started = now + [0, 30, 90, 90][i] * minute
    return {
      id: id + '-' + i,
      examId: id,
      paperId: p.id,
      mode: 'timed',
      started,
      deadline: started + (i ? 60 : 30) * minute,
      questionIds: i < 2 ? idsFor(p) : undefined,
      values: {},
    }
  })
  const run: ExamRun = {
    id,
    setId,
    title: set.title,
    started: now,
    stage: 'listening',
    deadline: drafts[0].deadline!,
    task: 1,
    drafts,
  }
  return { [examKey(id)]: run }
}
export function currentPart(run: ExamRun) {
  return run.stage === 'listening' ? 0 : run.stage === 'reading' ? 1 : run.task + 1
}

function publish(data: PracticeData, run: ExamRun, end: number): PracticeData {
  const { drafts, ...rest } = run
  const attempts = drafts.map((d) => d.id)
  const result: ExamResult = { ...rest, done: end, attempts }
  const patch: PracticeData = { [examKey(run.id)]: result }
  for (const draft of drafts) {
    patch[attemptKey(draft.id)] = { ...draft, done: Math.min(end, draft.deadline!) }
  }
  // One event represents the whole sitting, including both essays' shared hour.
  const log = {
    kind: 'mock',
    examId: run.id,
    at: end,
    title: '连续模考 · ' + run.title,
    elapsed: Math.max(0, Math.round((end - run.started) / 1000)),
  }
  patch.logs = [log, ...(data.logs || []).filter((l: PracticeData) => l.examId !== run.id)].sort(
    (a, b) => b.at - a.at
  )
  return patch
}

// Advancing early starts a new fixed-duration section immediately. On wake,
// anchor every elapsed section to its old deadline, never to the wake-up time.
function advance(data: PracticeData, run: ExamRun, now: number, submit = false): PracticeData {
  let current = run
  while (submit || now >= current.deadline) {
    const end = Math.min(now, current.deadline)
    if (current.stage === 'writing') return publish(data, current, end)
    const next = current.stage === 'listening' ? 1 : 2
    const deadline = end + 60 * minute
    const drafts = current.drafts.map((d, i) => {
      if (i < next - 1) return d
      if (i === next - 1) return { ...d, deadline: end }
      const started = i > 1 && next === 1 ? deadline : end
      return { ...d, started, deadline: started + 60 * minute }
    })
    current = { ...current, stage: next === 1 ? 'reading' : 'writing', deadline, drafts }
    submit = false
  }
  return { [examKey(current.id)]: current }
}

export function expireExams(data: PracticeData, now: number): PracticeData {
  const patch: PracticeData = {}
  for (const run of runs(data)) {
    if (run.done === undefined && run.deadline <= now)
      Object.assign(patch, advance({ ...data, ...patch }, run, now))
  }
  return patch
}

type Action = { type: 'save' | 'submit'; values?: PracticeData } | { type: 'task'; task: 1 | 2 }
export function changeExam(data: PracticeData, attemptId: string, action: Action, now: number): PracticeData {
  const old = activeExam(data)
  if (!old) return {}
  if (now >= old.deadline) return expireExams(data, now)
  const i = currentPart(old)
  // A delayed callback from a closed section must never change the new section.
  if (old.drafts[i].id !== attemptId) return {}
  if (action.type === 'task') {
    if (old.stage !== 'writing' || old.task === action.task) return {}
    const run: ExamRun = { ...old, task: action.task }
    return { [examKey(run.id)]: run }
  }
  const drafts = old.drafts.map((d, j) => (i === j ? { ...d, values: { ...d.values, ...action.values } } : d))
  return advance(data, { ...old, drafts }, now, action.type === 'submit')
}
