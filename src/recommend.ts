import { day, offset, type Plan, type State, type Task } from './model.ts'
import { dailyPick, noFiles, type Ready } from './dailyPlan.ts'
import { attemptsOf, localBooks, papers, type Skill } from './papers.ts'
import {
  observations,
  mistakes,
  sourceId,
  objective,
  idsFor,
  statusOf,
  breakdown,
  findPaper,
  kindLabel,
} from './review.ts'

type Rows = ReturnType<typeof observations>
export type Action = { k: Task; label: string; done: boolean; act: () => void }
export const examDays = (plan: Plan) =>
  plan.examDate ? Math.round((Date.parse(plan.examDate) - Date.parse(day())) / 86400000) : undefined
export const labels: Skill[] = ['listening', 'reading', 'writing', 'speaking']

export function strength(rows: Rows, plan: Plan) {
  const details = (['reading', 'listening'] as const).flatMap((kind) =>
    breakdown(rows, kind).map((summary) => ({
      ...summary,
      kind,
      goal: Number(plan.targets?.[kind] || plan.band),
    }))
  )
  return details
    .filter((g) => g.total >= 5 && g.correct < g.total && !plan.paused.includes(g.kind))
    .sort((a, b) => a.correct / a.total - b.correct / b.total || b.goal - a.goal || b.total - a.total)
}

export function recommendations(
  s: State,
  tasks: Action[],
  go: (link: string) => void,
  running = false,
  ready: Ready = noFiles
) {
  const today = day(),
    remaining =
      (s.plan.minutes || 60) -
      Math.floor(
        Object.entries(s.time).reduce((n, [key, value]) => n + (key.startsWith(today + ':') ? value : 0), 0) /
          60
      )
  const rows = observations(s.practice),
    attempts = attemptsOf(s.practice)
  const isOn = (k: Task) => !s.plan.paused.includes(k)
  const due = mistakes(rows).filter((x) => !x.mastered && x.due <= today && isOn(x.kind))
  const cards: { name: string; detail: string; cost: number; act: () => void }[] = []
  const used = new Set<Task>()
  let left = Math.max(0, remaining)
  function add(name: string, detail: string, cost: number, act: () => void, kind?: Task, urgent = false) {
    if (cards.length >= 3 || (!urgent && (left <= 0 || (kind && used.has(kind))))) return
    cost = Math.max(0, Math.min(cost, left))
    left -= cost
    cards.push({ name, detail, cost, act })
    if (kind) used.add(kind)
  }
  const open = (path: string) => () => go(path)
  if (running) add('继续连续模考', '离开页面仍在计时', 0, open('mock'), 'mock', true)
  const active = attempts.filter((a) => !a.done && findPaper(a.paperId))
  const resume = active.find((a) => a.deadline) || active.find((a) => isOn(findPaper(a.paperId)!.kind))
  if (resume) {
    const p = findPaper(resume.paperId)!
    add(
      resume.deadline ? '继续限时作答' : '接着上次练',
      p.title,
      15,
      open(p.kind + '/papers/try-' + resume.id),
      p.kind,
      !!resume.deadline
    )
  }
  const pending = attempts.find(
    (a) => ['待核对', '部分核对'].includes(statusOf(a)) && isOn(findPaper(a.paperId)!.kind)
  )
  if (pending) {
    const p = findPaper(pending.paperId)!
    add('核对' + kindLabel[p.kind] + '答卷', p.title, 5, open(p.kind + '/papers/try-' + pending.id), p.kind)
  }
  if (due.length)
    add(
      '复习到期错题',
      '共 ' + due.length + ' 道 · 先练 ' + Math.min(due.length, 5, Math.max(1, Math.floor(left / 3))) + ' 道',
      Math.min(15, due.length * 3),
      open('notes/wrong/due')
    )
  const upcoming = examDays(s.plan)
  if (
    upcoming !== undefined &&
    upcoming > 1 &&
    upcoming <= 14 &&
    isOn('mock') &&
    left >= 150 &&
    !running &&
    !s.practice.logs?.some((l: any) => l.kind === 'mock' && day(l.at) >= offset(-2))
  ) {
    add('考前连续模考', '预留听读写完整时间', 150, open('mock'), 'mock')
  }
  const activeSubjects = (['reading', 'listening'] as const).filter(
    (kind) => !used.has(kind) && isOn(kind) && tasks.some((t) => t.k === kind && !t.done)
  )
  const picks = activeSubjects.map((kind) => ({ kind, ...dailyPick(s.practice, kind, ready) }))
  picks.sort(
    (a, b) => (a.weak ? a.weak.correct / a.weak.total : 1) - (b.weak ? b.weak.correct / b.weak.total : 1)
  )
  for (const { kind, selected, reason } of picks) {
    const cost = kind === 'reading' ? 20 : 8
    if (!selected || cost > left) continue
    add(
      kindLabel[kind] +
        ' · ' +
        (kind === 'reading' ? 'Passage ' : 'Part ') +
        selected.part +
        ' · ' +
        selected.origin,
      selected.paper.title + ' · ' + reason,
      cost,
      open(selected.url),
      kind
    )
  }
  for (const task of tasks.filter((t) => !t.done && isOn(t.k)))
    add(task.label, '今日计划', task.k === 'writing' ? 25 : task.k === 'reading' ? 20 : 10, task.act, task.k)
  return { cards, remaining, upcoming }
}
export function bookProgress(rows: Rows) {
  return localBooks.map((doc) => {
    const pool = papers.filter((p) => p.doc === doc && objective(p) && sourceId(p) === p.id)
    const attempted = rows.filter((x) => x.first && x.paper?.doc === doc)
    const complete = pool.filter(
      (p) => attempted.filter((x) => x.root === p.id).length === idsFor(p).length
    ).length
    return {
      doc,
      total: pool.reduce((n, p) => n + idsFor(p).length, 0),
      graded: attempted.length,
      complete,
      count: pool.length,
    }
  })
}
export function weekStats(s: State, rows: Rows, end = day(), start = offset(-6)) {
  const range = (at: number) => day(at) >= start && day(at) <= end
  const within = rows.filter((x) => range(x.at))
  const logs = (s.practice.logs || []).filter((l: any) => range(l.at))
  const exams = attemptsOf(s.practice).filter((a) => a.examId && a.done && range(a.done))
  const skills = labels.map((kind) => {
    const attempted = within.filter((x) => x.kind === kind && x.first)
    return {
      kind,
      correct: attempted.filter((x) => x.correct).length,
      total: attempted.length,
      completed:
        logs.filter((l: any) => l.kind === kind).length +
        exams.filter((a) => findPaper(a.paperId)?.kind === kind).length,
    }
  })
  const ranking = new Map<string, number>()
  for (const r of within) if (!r.correct && r.reason) ranking.set(r.reason, (ranking.get(r.reason) || 0) + 1)
  const repeats = within.filter((x) => !x.first)
  return {
    skills,
    ranking: [...ranking].sort((a, b) => b[1] - a[1]),
    days: new Set([...logs, ...s.history.filter((x) => range(x.at)), ...within].map((x) => day(x.at))).size,
    repeat: repeats.length,
    hits: repeats.filter((x) => x.correct).length,
  }
}
