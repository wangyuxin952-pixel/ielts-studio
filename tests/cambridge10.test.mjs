import { test } from 'node:test'
import assert from 'node:assert/strict'
import { papers, docs, materials, indexedBook, updateAttempt, attemptKey, isGeneral } from '../src/papers.ts'
import { gradeStats, selectAnswers, markAnswers, questionRange as range } from '../src/paperGrading.ts'

const book = indexedBook('c10')
const all = papers.filter((p) => p.doc === 'c10')
const find = (id) => all.find((p) => p.id === 'c10-' + id)
const omitted = [[...range(27, 30), 34, 35, 38, 39, 40], [...range(14, 22), 26], range(3, 13), [], [], []]

test('Cambridge 10 covers only questions with both a prompt and enough source text, in all three reading modes', () => {
  assert.equal(docs.c10.pages, 112)
  assert.equal(docs.c10key.pages, 43)
  const reading = all.filter((p) => p.kind === 'reading')
  const full = reading.filter((p) => p.id === p.keyId)
  const parts = reading.filter((p) => p.group === '分篇练习')
  const drills = reading.filter((p) => p.group === '题型专项')
  assert.equal(full.length, 6)
  assert.equal(parts.length, 18)
  assert.equal(drills.length, 43)
  assert.equal(new Set(drills.flatMap((p) => p.skills)).size, 12)
  assert.equal(parts.filter(isGeneral).length, 6)
  assert.deepEqual(
    full.map((p) => p.questionIds.length),
    [31, 30, 29, 40, 40, 40]
  )
  for (const [i, p] of full.entries()) {
    const ids = range(1, 40).filter((n) => !omitted[i].includes(n))
    assert.deepEqual(p.questionIds, ids)
    assert.equal(p.minutes, omitted[i].length ? undefined : 60)
    assert.equal(Boolean(book.warning(p)), Boolean(omitted[i].length))
    assert.deepEqual(p.answerPages, [[23, 25, 27, 29, 30, 31][i]])
    for (const units of [parts, drills]) {
      const related = units.filter((a) => a.keyId === p.id)
      assert.deepEqual(
        related.flatMap((a) => a.questionIds),
        ids
      )
      for (const a of related) {
        assert.deepEqual(a.answerPages, p.answerPages)
        for (const n of a.questionIds) {
          const resources = book.pages(a, n)
          assert.deepEqual(resources, book.pages(p, n))
          assert.ok(resources.text.length && resources.questions.length)
          assert.ok([...resources.text, ...resources.questions].every((page) => a.pages.includes(page)))
          assert.ok(a.skills.includes(book.block(a, n).type))
        }
      }
    }
    for (const n of omitted[i]) assert.equal(book.block(p, n), undefined)
  }
  assert.equal(parts.filter((p) => !p.minutes).length, 3)
  assert.deepEqual(book.pages(find('b-r'), 8), { text: [103], questions: [102], passage: 1 })
  assert.match(book.hint(find('2-r-p2'), 23), /顺序不限/)
})

test('Cambridge 10 listening skips missing Section 2, preserves the six unordered pairs and uses the correct keys', () => {
  const listening = all.filter((p) => p.kind === 'listening')
  assert.equal(listening.length, 4)
  assert.deepEqual(
    listening.map((p) => p.answerPages[0]),
    [22, 24, 26, 28]
  )
  assert.deepEqual(
    listening.map((p) => p.minutes),
    [30, 30, 30, undefined]
  )
  for (const [i, p] of listening.entries()) {
    const ids = p.questionIds || range(1, 40)
    assert.deepEqual(ids, i === 3 ? [...range(1, 10), ...range(21, 40)] : range(1, 40))
    for (const n of ids) {
      const { text, passage } = book.pages(p, n)
      assert.equal(passage, Math.ceil(n / 10))
      assert.ok(text.length && text.every((page) => p.pages.includes(page)))
    }
    const pairs = ids.filter((n) => book.paired(p, n))
    assert.deepEqual(pairs, i % 2 === 0 ? [11, 12] : [21, 22, 23, 24])
    for (const n of pairs) assert.equal(book.options(p, n).length, 5)
  }
  const p = find('4-l')
  assert.deepEqual(book.pages(p, 21).text, [67, 68])
  assert.deepEqual(book.pages(p, 11).text, [])
  assert.match(book.warning(p), /11–20/)
  assert.deepEqual(p.transcriptPages, range(16, 21))
})

test('the scan gaps cannot cause lost points, and older books and drills keep separate records', () => {
  const table = Object.fromEntries(range(1, 40).map((n) => [n, { ids: [n], accepted: ['sample'] }]))
  for (const id of ['1-r', '2-r', '3-r', '4-l']) {
    const p = find(id)
    const ids = p.questionIds
    const key = selectAnswers(table, ids)
    const answers = Object.fromEntries(ids.map((n) => [n, 'sample']))
    assert.equal(gradeStats(ids, markAnswers(key, answers)).correct, ids.length)
    assert.deepEqual(gradeStats(ids, markAnswers(key, {})).wrong, ids)
  }
  const ids = ['c8-1-r', 'c9-1-r', 'c10-1-r', 'c10-1-r-p1', 'c10-1-r-q1']
  const data = Object.fromEntries(
    ids.map((id) => [attemptKey(id), { id, paperId: id, started: 1, mode: 'study', values: {} }])
  )
  const patch = updateAttempt(data, ids[4], { answers: { 1: 'sample' } }, {}, true, 10)
  assert.ok(patch[attemptKey(ids[4])].done)
  assert.ok(ids.slice(0, 4).every((id) => !patch[attemptKey(id)]))
})

test('all Cambridge 10 writing samples and speaking topic cards use the matching book and task', () => {
  assert.deepEqual(
    all.filter((p) => p.kind === 'writing').flatMap((p) => p.answerPages),
    range(32, 43)
  )
  assert.deepEqual(
    all.filter((p) => p.kind === 'speaking').map((p) => p.pages[0]),
    [21, 21, 21, 43, 43, 43, 64, 64, 64, 86, 86, 86]
  )
  for (const p of all) assert.deepEqual(materials(p), p.kind === 'speaking' ? ['c10'] : ['c10', 'c10key'])
})
