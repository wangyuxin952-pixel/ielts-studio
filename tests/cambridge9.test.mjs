import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cambridge9, c9Pages, c9Block, c9Options, c9Warning } from '../src/cambridge9.ts'
import { materials, papers, updateAttempt, attemptKey } from '../src/papers.ts'
import { selectAnswers, gradeStats, markAnswers } from '../src/paperGrading.ts'

const reads = cambridge9.filter((p) => p.kind === 'reading')
const tests = reads.filter((p) => p.keyId === p.id)
const parts = reads.filter((p) => p.group === '分篇练习')
const drills = reads.filter((p) => p.group === '题型专项')
const find = (id) => papers.find((p) => p.id === id)
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i)

test('all three Cambridge 9 reading views cover the same 225 original questions exactly once', () => {
  assert.deepEqual([tests.length, parts.length, drills.length], [6, 18, 47])
  assert.equal(new Set(drills.flatMap((p) => p.skills)).size, 14)
  assert.equal(new Set(drills.map((p) => p.title)).size, drills.length)
  assert.deepEqual(
    tests.map((p) => p.questionIds.length),
    [40, 40, 32, 40, 40, 33]
  )
  for (const full of tests) {
    for (const group of [parts, drills]) {
      const units = group.filter((p) => p.keyId === full.id)
      assert.deepEqual(
        units.flatMap((p) => p.questionIds),
        full.questionIds
      )
      for (const unit of units) {
        assert.deepEqual(unit.answerPages, full.answerPages)
        assert.deepEqual(unit.questionIds, range(unit.first, unit.last))
      }
    }
    for (const id of full.questionIds) {
      const { text, questions, passage } = c9Pages(full, id)
      assert.ok([...text, ...questions].every((page) => full.pages.includes(page)))
      assert.ok(text.length && questions.length && passage >= 1 && passage <= 3)
      assert.ok(full.skills.includes(c9Block(full, id).type))
    }
  }
  assert.deepEqual(c9Pages(find('c9-a-r'), 7).text, [96])
  assert.deepEqual(c9Pages(find('c9-a-r'), 22).text, [100])
  assert.deepEqual(c9Pages(find('c9-b-r'), 8).text, [109])
})

test('missing pages do not count as blanks, incorrect answers or timed full tests', () => {
  for (const [id, ids] of [
    ['c9-3-r', range(1, 32)],
    ['c9-b-r', [...range(1, 20), ...range(28, 40)]],
  ]) {
    const p = find(id)
    assert.equal(p.minutes, undefined)
    assert.deepEqual(p.questionIds, ids)
    assert.ok(c9Warning(p))
    const make = (i) => ({ ids: [i], accepted: ['example'] })
    const full = Object.fromEntries(range(1, 40).map((i) => [i, make(i)]))
    const key = selectAnswers(full, ids)
    const marks = markAnswers(key, Object.fromEntries(ids.map((n) => [n, 'example'])))
    assert.equal(Object.keys(marks).length, ids.length)
    assert.equal(gradeStats(ids, marks).correct, ids.length)
    assert.deepEqual(gradeStats(ids, markAnswers(key, {})).wrong, ids)
  }
  assert.equal(c9Block(find('c9-b-r'), 21), undefined)
  assert.equal(c9Block(find('c9-3-r'), 33), undefined)
})

test('a drill preserves whole multiple-choice groups and does not leak unrelated marks', () => {
  for (const [name, ids] of [
    ['c9-2-r-q11', [11, 12]],
    ['c9-3-r-q18', range(18, 22)],
  ]) {
    const p = find(name)
    assert.deepEqual(p.questionIds, ids)
    const rows = Object.fromEntries(ids.map((id, i) => [id, { ids, accepted: [String(i)] }]))
    rows[1] = { ids: [1], accepted: ['example'] }
    assert.equal(selectAnswers(rows, ids.slice(1)), undefined)
    const key = selectAnswers(rows, ids)
    const responses = Object.fromEntries(ids.map((n, i) => [n, String(ids.length - i - 1)]))
    const marks = markAnswers(key, responses)
    assert.equal(gradeStats(ids, marks).correct, ids.length)
    assert.equal(marks[1], undefined)
  }
})

test('listening, writing and speaking use their own book with correct post-submission pages', () => {
  const listening = cambridge9.filter((p) => p.kind === 'listening')
  assert.equal(listening.length, 4)
  for (const p of listening) {
    assert.ok(c9Warning(p, 1))
    assert.equal(c9Warning(p, 11), '')
    assert.equal(new Set(p.transcriptPages).size, p.transcriptPages.length)
    for (const n of range(1, 40)) {
      const { text, passage } = c9Pages(p, n)
      assert.equal(passage, Math.ceil(n / 10))
      assert.ok(text.length && text.every((page) => p.pages.includes(page)))
    }
  }
  assert.equal(c9Options(find('c9-2-l'), 20).length, 9)
  assert.deepEqual(
    cambridge9.filter((p) => p.kind === 'writing').flatMap((p) => p.answerPages),
    range(33, 44)
  )
  assert.equal(cambridge9.filter((p) => p.kind === 'speaking').length, 12)
  for (const p of cambridge9) assert.deepEqual(materials(p), p.kind === 'speaking' ? ['c9'] : ['c9', 'c9key'])
  assert.deepEqual(materials(find('c8-1-r')), ['c8', 'c8key'])
})

test('book and drill history remain independent when the same question is repeated', () => {
  const ids = ['c9-1-r', 'c9-1-r-p1', 'c9-1-r-q1', 'c8-1-r']
  const data = Object.fromEntries(
    ids.map((paperId) => [
      attemptKey(paperId),
      { id: paperId, paperId, mode: 'study', values: {}, started: 1 },
    ])
  )
  const patch = updateAttempt(data, ids[2], { answers: { 1: 'example' } }, { score: 1, total: 7 }, true, 1000)
  assert.equal(patch.logs[0].total, 7)
  assert.ok(ids.filter((id) => id !== ids[2]).every((id) => !patch[attemptKey(id)]))
})
