import test from 'node:test'
import assert from 'node:assert/strict'
import { attemptKey, updateAttempt } from '../src/papers.ts'
import { offset, empty, merge } from '../src/model.ts'
import { reading } from '../src/lessons.ts'
import { weekStats, recommendations, strength, bookProgress } from '../src/recommend.ts'
import {
  findPaper,
  idsFor,
  attemptPaper,
  mistakes,
  observations,
  groupFor,
  statusOf,
  retryIds,
  breakdown,
} from '../src/review.ts'
const t = new Date(2026, 2, 7, 10).getTime()
function paper(id, paperId, marks, at = t, options = {}) {
  const started = at - 1000,
    values = { ...(marks ? { marks } : {}) }
  return { [attemptKey(id)]: { id, paperId, started, done: at, mode: 'study', values, ...options } }
}
const attempt = (data, id) => data[attemptKey(id)]
test('one source question for full, passage and drill; a retry never replaces the original', () => {
  const base = paper('a', 'c10-2-r-q23', { 23: true, 24: false, 25: false }, t, {
    total: 3,
    score: 1,
    wrong: [24, 25],
  })
  const other = paper('b', 'c10-2-r-p2', { 24: false }, t + 1000)
  const data = {
    ...base,
    ...other,
    ...paper('c', 'c10-2-r', { 24: true }, t + 2000, { questionIds: [24], retry: true }),
  }
  const rows = observations(data),
    list = mistakes(rows)
  assert.equal(list.length, 2)
  const one = list.find((x) => x.n === 24)
  assert.equal(one.errors, 2)
  assert.equal(one.stage, 1)
  assert.equal(one.due, offset(1, t))
  assert.equal(rows.filter((r) => r.first).length, 3)
  assert.equal(bookProgress(rows).find((p) => p.doc === 'c10').graded, 3)
  assert.equal(attempt(data, 'a').score, 1)
  assert.deepEqual(retryIds(list), [24, 25])
  assert.equal(
    breakdown(rows, 'reading').reduce((n, r) => n + r.again, 0),
    2
  )
})
test('pending, partial, and manual changes keep unanswered verdicts out of the wrong list', () => {
  const data = paper('blank', 'c9-1-r', null)
  assert.equal(statusOf(attempt(data, 'blank')), '待核对')
  assert.equal(observations(data).length, 0)
  Object.assign(data, updateAttempt(data, 'blank', { overrides: { 1: false, 2: true } }))
  assert.equal(statusOf(attempt(data, 'blank')), '部分核对')
  assert.deepEqual(
    mistakes(observations(data)).map((x) => x.n),
    [1]
  )
  Object.assign(data, updateAttempt(data, 'blank', { overrides: { 1: true, 2: true } }))
  assert.equal(mistakes(observations(data)).length, 0)
})
test('legacy scan keeps forty answers but missing evidence is excluded from future exercises', () => {
  for (const [id, n, total] of [
    ['c8-3-r', 21, 34],
    ['c8-4-l', 27, 36],
  ]) {
    const p = findPaper(id),
      data = paper('legacy', id, { [n]: false, 1: true })
    assert.equal(idsFor(p).length, total)
    assert.equal(idsFor(attemptPaper(p, attempt(data, 'legacy'))).length, 40)
    assert.equal(mistakes(observations(data)).length, 0)
    assert.equal(
      idsFor(attemptPaper(p, { ...attempt(data, 'legacy'), questionIds: idsFor(p) })).length,
      total
    )
  }
})
test('shared slots are atomic for old, new and supplied materials', () => {
  const data = paper('old', 'c8-3-r-q14', { 16: false })
  assert.deepEqual(retryIds(mistakes(observations(data))), [14, 15, 16, 17, 18])
  assert.deepEqual(groupFor('r-full', 25), [24, 25])
  assert.deepEqual(groupFor('l-s3', 14), [13, 14])
  assert.deepEqual(groupFor('c20-1-r', 15, [[15, 16]]), [15, 16])
})
test('review intervals follow local days, ignore early wins, reset after a relapse', () => {
  const data = paper('e', 'c9-1-r', { 1: false })
  const add = (id, d, correct = true) => {
    const at = new Date(offset(d, t) + 'T12:00:00').getTime()
    Object.assign(data, paper(id, 'c9-1-r', { 1: correct }, at))
    return mistakes(observations(data))[0]
  }
  assert.equal(add('win', 0).due, offset(1, t))
  assert.equal(add('early', 0).stage, 1)
  assert.equal(add('one', 1).due, offset(4, t))
  assert.equal(add('three', 4).due, offset(11, t))
  assert.equal(add('seven', 11).due, offset(25, t))
  assert.equal(add('fourteen', 25).mastered, true)
  const again = add('relapse', 26, false)
  assert.equal(again.mastered, false)
  assert.equal(again.stage, 0)
  assert.equal(again.due, offset(26, t))
})
test('daily retries count just one question and older r4 records are not expanded', () => {
  const l = reading.find((x) => x.id === 'r4'),
    key = l.id + '-0'
  const data = {
    logs: [
      { lessons: [l.id], at: t, answers: {}, total: 5 },
      { lessons: [l.id], at: t + 2, answers: { [key]: l.qs[0].answer }, total: 1, filter: '@' + key },
    ],
  }
  const rows = observations(data)
  assert.equal(rows.length, 6)
  assert.equal(mistakes(rows).filter((x) => x.stage === 1).length, 1)
  assert.equal(rows.filter((x) => x.first).length, 5)
})
test('smart tasks use selected time, enabled subjects and actual sample sizes', () => {
  const s = empty()
  s.plan.minutes = 10
  s.practice = paper('a', 'c9-1-l', { 1: false, 2: true, 3: false }, Date.now(), { questionIds: [1, 2, 3] })
  assert.equal(strength(observations(s.practice), s.plan).length, 0)
  const routes = []
  const { cards } = recommendations(s, [], (r) => routes.push(r))
  assert.ok(cards.reduce((n, c) => n + c.cost, 0) <= 10)
  cards[0].act()
  assert.deepEqual(routes, ['notes/wrong/due'])
  s.plan.paused.push('listening')
  assert.equal(recommendations(s, [], () => {}).cards.length, 0)
  assert.equal(weekStats(s, observations(s.practice)).skills.find((g) => g.kind === 'listening').total, 3)
  const emptyStats = weekStats(empty(), [])
  assert.equal(emptyStats.days, 0)
  assert.equal(emptyStats.repeat, 0)
})
test('finished exam cannot be reopened by later sync of an earlier draft', () => {
  const a = empty(),
    b = empty()
  a.practice['exam:1'] = { done: t }
  b.practice['exam:1'] = { drafts: [] }
  a.clocks['p:exam:1'] = t
  b.clocks['p:exam:1'] = t + 1
  assert.equal(merge(a, b).practice['exam:1'].done, t)
  assert.equal(merge(b, a).practice['exam:1'].done, t)
})
