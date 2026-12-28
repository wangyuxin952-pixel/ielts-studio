import { test } from 'node:test'
import assert from 'node:assert/strict'
import { attemptsOf, attemptKey } from '../src/papers.ts'
import {
  activeExam,
  changeExam,
  currentPart,
  examMaterial,
  examResults,
  examSets,
  expireExams,
  nextExamDeadline,
  startExam,
} from '../src/exam.ts'

const minute = 60000,
  start = 1700000000000
const begin = () => startExam({}, 'c9-2', 'sample', start)
function apply(state, action, m) {
  const run = activeExam(state)
  return { ...state, ...changeExam(state, run.drafts[currentPart(run)].id, action, start + m * minute) }
}
const save = (values) => ({ type: 'save', values })
const submit = { type: 'submit' }

test('only complete academic sets can start and all required parts share one edition', () => {
  const complete = examSets.filter((s) => !s.missing.length)
  assert.deepEqual(complete.map((s) => s.id).sort(), ['c8-1', 'c8-2', 'c9-1', 'c9-2', 'c9-4'])
  for (const set of examSets) {
    if (set.missing.length) assert.deepEqual(startExam({}, set.id, 'demo', start), {})
    else
      assert.deepEqual(
        set.parts.map((p) => p.id),
        ['l', 'r', 'w1', 'w2'].map((k) => set.id + '-' + k)
      )
  }
  const set = complete[0]
  const book = { verified: true, count: 120 }
  const key = { verified: true, count: 44, keys: {} }
  assert.deepEqual(examMaterial(set, book, key), { ready: true, answers: false })
  for (const p of set.parts.slice(0, 2)) {
    key.keys[p.id] = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [i + 1, { accepted: ['x'] }]))
  }
  assert.deepEqual(examMaterial(set, book, key), { ready: true, answers: true })
  assert.equal(examMaterial(set, { ...book, count: 5 }, key).ready, false)
  assert.equal(examMaterial(set, book, { ...key, verified: false }).answers, false)
  delete key.keys[set.parts[0].id][29]
  assert.equal(examMaterial(set, book, key).answers, false)
})

test('one running exam hides drafts, rejects stale events and switches essays without resetting time', () => {
  let data = begin()
  assert.deepEqual(startExam(data, 'c8-1', 'second', start), {})
  assert.equal(nextExamDeadline(data), start + 30 * minute)
  assert.ok(activeExam(data).drafts.every((d) => d.examId === 'sample' && d.mode === 'timed'))
  data = apply(data, save({ answers: { 1: 'foo' } }), 4)
  data = apply(data, submit, 10)
  assert.equal(activeExam(data).stage, 'reading')
  assert.equal(nextExamDeadline(data), start + 70 * minute)
  assert.deepEqual(changeExam(data, 'sample-0', save({ answers: { 1: 'late' } }), start + 11 * minute), {})
  data = apply(data, submit, 30)
  assert.equal(activeExam(data).stage, 'writing')
  data = apply(data, save({ draft: 'First essay' }), 35)
  data = apply(data, { type: 'task', task: 2 }, 40)
  data = apply(data, save({ draft: 'Second essay' }), 48)
  data = apply(data, { type: 'task', task: 1 }, 55)
  assert.equal(nextExamDeadline(data), start + 90 * minute)
  assert.equal(activeExam(data).drafts[2].values.draft, 'First essay')
  assert.equal(attemptsOf(data).length, 0)
  assert.equal(data.logs, undefined)
  data = apply(data, submit, 58)
  assert.equal(activeExam(data), undefined)
  assert.equal(examResults(data).length, 1)
  assert.equal(nextExamDeadline(data), Infinity)
  assert.equal(attemptsOf(data).length, 4)
  assert.equal(data[attemptKey('sample-0')].values.answers[1], 'foo')
  assert.equal(data[attemptKey('sample-3')].values.draft, 'Second essay')
  assert.equal(data[attemptKey('sample-0')].done, start + 10 * minute)
  assert.equal(data[attemptKey('sample-2')].done, start + 58 * minute)
  assert.equal(data.logs.length, 1)
  assert.equal(data.logs[0].kind, 'mock')
  assert.equal(data.logs[0].elapsed, 58 * 60)
  assert.deepEqual(expireExams(data, start + 200 * minute), {})
})

test('expired sections anchor to their deadlines after reload and ignore late answers', () => {
  let data = apply(begin(), save({ answers: { 2: 'mine' } }), 29)
  data = apply(data, save({ answers: { 2: 'too late' } }), 30)
  assert.equal(activeExam(data).stage, 'reading')
  assert.equal(activeExam(data).drafts[0].values.answers[2], 'mine')
  data = JSON.parse(JSON.stringify(begin()))
  data = { ...data, ...expireExams(data, start + 132 * minute) }
  assert.equal(activeExam(data).stage, 'writing')
  assert.equal(nextExamDeadline(data), start + 150 * minute)
  assert.equal(attemptsOf(data).length, 0)
  const old = { kind: 'mock', at: start - 1, elapsed: 60 }
  data = { ...begin(), logs: [old] }
  data = { ...data, ...expireExams(data, start + 200 * minute) }
  assert.equal(data.logs.length, 2)
  assert.equal(data.logs[0].elapsed, 150 * 60)
  assert.equal(data.logs[1], old)
  assert.equal(data[attemptKey('sample-1')].done, start + 90 * minute)
  assert.equal(data[attemptKey('sample-3')].done, start + 150 * minute)
  assert.deepEqual(expireExams(data, start + 300 * minute), {})
})
