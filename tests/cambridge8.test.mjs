import { test } from 'node:test'
import assert from 'node:assert/strict'
import { book8 as book } from '../src/cambridge8.ts'
import { papers, isGeneral } from '../src/papers.ts'
import { gradeStats, markAnswers, selectAnswers, questionRange as range } from '../src/paperGrading.ts'

const all = papers.filter((p) => p.doc === 'c8')
const find = (id) => all.find((p) => p.id === 'c8-' + id)
const originalIds = range(1, 40)

test('Cambridge 8 sections and drills cover the same 234 reading questions as the six full papers', () => {
  const reading = all.filter((p) => p.kind === 'reading')
  const full = reading.filter((p) => p.keyId === p.id)
  const parts = reading.filter((p) => p.group === '分篇练习')
  const drills = reading.filter((p) => p.group === '题型专项')
  assert.equal(full.length, 6)
  assert.equal(parts.length, 18)
  assert.equal(parts.filter(isGeneral).length, 6)
  assert.equal(drills.length, 49)
  assert.equal(new Set(drills.flatMap((p) => p.skills)).size, 14)
  assert.deepEqual(
    full.map((p) => p.questionIds.length),
    [40, 40, 34, 40, 40, 40]
  )
  assert.deepEqual(
    full.map((p) => p.minutes),
    [60, 60, undefined, 60, 60, 60]
  )
  assert.deepEqual(
    full.flatMap((p) => p.answerPages),
    [24, 26, 28, 30, 31, 32]
  )
  for (const p of full) {
    for (const units of [parts, drills]) {
      const related = units.filter((a) => a.keyId === p.id)
      assert.deepEqual(
        related.flatMap((a) => a.questionIds),
        p.questionIds
      )
      for (const unit of related) {
        assert.deepEqual(unit.answerPages, p.answerPages)
        for (const n of unit.questionIds) {
          const pages = book.pages(unit, n)
          assert.deepEqual(pages, book.pages(p, n))
          assert.ok(pages.text.length && pages.questions.length)
          assert.ok([...pages.text, ...pages.questions].every((page) => unit.pages.includes(page)))
          assert.ok(unit.skills.includes(book.block(unit, n).type))
          assert.deepEqual(book.options(unit, n), book.options(p, n))
        }
      }
    }
  }
})

test('Cambridge 8 keeps multiple texts, prompts, grouped answers and scan notices in their own drills', () => {
  assert.deepEqual(book.pages(find('a-r-p1'), 5), { text: [95], questions: [96], passage: 1 })
  assert.deepEqual(book.pages(find('a-r-p1'), 8), { text: [97], questions: [98], passage: 1 })
  assert.deepEqual(book.pages(find('b-r-q15'), 20), { text: [112, 113], questions: [113], passage: 2 })
  assert.deepEqual(book.pages(find('2-r-p3'), 34).questions, [42])
  assert.deepEqual(book.pages(find('2-r-p3'), 35).questions, [43])
  assert.equal(book.warning(find('1-r-q27')), '')
  assert.match(book.warning(find('1-r-q31')), /模糊/)
  assert.equal(book.warning(find('3-r-p3')), '')
  assert.match(book.warning(find('3-r-p2')), /21–26 题不计分/)
  assert.equal(find('3-r-p2').minutes, undefined)
  assert.deepEqual(find('3-r-p2').questionIds, range(14, 20))
  assert.deepEqual(find('3-r-q14').questionIds, range(14, 18))
  assert.equal(book.options(find('3-r-q14'), 14).length, 11)
  assert.match(book.hint(find('3-r-q14'), 14), /5 项/)
  assert.match(book.hint(find('a-r-q4'), 5), /两项活动/)
  assert.match(book.hint(find('b-r-q39'), 39), /两个字母/)
  assert.equal(book.options(find('b-r-q39'), 40), undefined)
  assert.deepEqual(
    originalIds.filter((n) => book.paired(find('4-l'), n)),
    [21, 22, 23, 24]
  )
  assert.match(book.hint(find('1-l'), 16), /3 项/)
})

test('Cambridge 8 new attempts skip damaged questions while saved attempts retain all 40 questions', () => {
  const table = Object.fromEntries(originalIds.map((n) => [n, { ids: [n], accepted: ['sample'] }]))
  for (const [id, from, to] of [
    ['3-r', 21, 26],
    ['4-l', 27, 30],
  ]) {
    const p = find(id)
    const old = { ...p, questionIds: originalIds }
    assert.equal(p.minutes, undefined)
    assert.deepEqual(
      p.questionIds,
      originalIds.filter((n) => n < from || n > to)
    )
    assert.match(book.warning(p), /不计分/)
    assert.match(book.warning(old), /旧答卷/)
    for (const n of range(from, to)) {
      assert.deepEqual(book.pages(p, n).text, [])
      assert.equal(book.block(p, n), undefined)
      assert.ok(book.pages(old, n).text.length)
    }
    const answers = Object.fromEntries(p.questionIds.map((n) => [n, 'sample']))
    for (const copy of [p, old]) {
      const ids = copy.questionIds
      const key = selectAnswers(table, ids)
      const result = gradeStats(ids, markAnswers(key, answers))
      assert.equal(result.total, ids.length)
      assert.equal(result.correct, p.questionIds.length)
      assert.deepEqual(result.wrong, copy === p ? [] : range(from, to))
    }
    if (id === '3-r') {
      assert.deepEqual(book.pages(p, 20), { text: [61], questions: [64], passage: 2 })
      assert.deepEqual(book.pages(old, 26), { text: [61, 62], questions: [64], passage: 2 })
      assert.equal(book.block(old, 26).type, '判断题')
      assert.deepEqual(book.options(old, 26), ['TRUE', 'FALSE', 'NOT GIVEN'])
    } else {
      assert.deepEqual(book.pages(p, 26).text, [75])
      assert.deepEqual(book.pages(old, 28).text, [76, 75])
      assert.deepEqual(book.pages(p, 31).text, [77, 78])
    }
  }
})
