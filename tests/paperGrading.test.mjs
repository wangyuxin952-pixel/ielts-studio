import { test } from 'node:test'
import assert from 'node:assert/strict'
import { gradeStats, markAnswers, parseAnswerKey, questionRange } from '../src/paperGrading.ts'

test('reading keeps original question numbers and rejects incomplete or ambiguous keys', () => {
  assert.deepEqual(questionRange(9, 11), [9, 10, 11])
  assert.deepEqual(markAnswers(parseAnswerKey('North\nWest\nSouth', 9, 11), { 9: 'north', 10: 'WEST' }), {
    9: true,
    10: true,
    11: false,
  })
  for (const invalid of ['7 A\n8 B', '7 A\n7 B\n9 C', '7 A\n8 B\n10 C', '7 A\n8 & 9 C', '7 A\nB\n9 C', '']) {
    assert.equal(parseAnswerKey(invalid, 7, 9), null)
  }
  assert.equal(parseAnswerKey('7 A\n8 B\n9 C', 7, 9, 'large'), null)
})

test('all 40 rows are required in the full key, then individual sections are selected', () => {
  const text = questionRange(1, 40)
    .map((n) => n + '. example ' + n)
    .join('\n')
  const section = parseAnswerKey('READING PASSAGE 1\n' + text, 14, 26, 'large')
  assert.deepEqual(Object.keys(section).map(Number), questionRange(14, 26))
  assert.equal(markAnswers(section, { 26: 'example 26' })[26], true)
  assert.equal(parseAnswerKey(text + '\n35 B', 14, 26, 'large'), null)
})

test('reading normalises case, spacing, optional words, alternative spellings and abbreviations', () => {
  const key = parseAnswerKey(
    [
      '1 (a/the) lighthouse',
      '2 fibre/fiber optics',
      '3 new building / new premises',
      '4 FALSE',
      '5 YES',
      '6 NOT GIVEN',
      '7 day-to-day',
      '8 museum(s)',
      '9 air travel ■ aircraft',
      '10 a bicycle | a bike',
    ].join('\n'),
    1,
    10
  )
  const answers = {
    1: 'the lighthouse',
    2: 'ＦＩＢＥＲ   optics ',
    3: 'New Premises',
    4: 'f',
    5: 'y',
    6: 'ng',
    7: 'day–to-day',
    8: 'museums',
    9: 'AIRCRAFT',
    10: 'a bike',
  }
  const all = questionRange(1, 10)
  assert.equal(gradeStats(all, markAnswers(key, answers)).correct, 10)
  const check = markAnswers(key, {
    ...answers,
    1: 'lighthouse',
    2: 'fiber',
    3: 'building',
    4: 'NO',
    5: 'true',
    7: 'day today',
    8: 'museum',
  })
  assert.deepEqual(gradeStats(all, check).wrong, [2, 3, 4, 5, 7])
})

test('printed skill keys can contain page headings, labels and heading descriptions', () => {
  const raw = 'Page 7 of 11\nIELTS.org\nAnswer Key\n9. iii ■ Heading example\n10. C Example text\n11. False'
  const key = parseAnswerKey(raw, 9, 11, 'skill')
  assert.deepEqual(markAnswers(key, { 9: 'III', 10: 'c', 11: 'false' }), { 9: true, 10: true, 11: true })
})

test('paired questions accept either order, count each option once and allow partial credit', () => {
  const key = parseAnswerKey('1 & 2 in either order:\n• X\n• Y\n3 & 4 A, B', 1, 4)
  assert.deepEqual(markAnswers(key, { 1: 'Y', 2: 'X', 3: 'b', 4: 'b' }), {
    1: true,
    2: true,
    3: true,
    4: false,
  })
  assert.deepEqual(markAnswers(key, { 1: 'Z', 2: 'X', 3: 'A, B' }), { 1: false, 2: true, 3: false, 4: false })
  const shared = parseAnswerKey('1 & 2 north | south, south | west', 1, 2)
  assert.deepEqual(markAnswers(shared, { 1: 'south', 2: 'north' }), { 1: true, 2: true })
})

test('unmarked questions stay pending and overrides do not modify the automatic result', () => {
  const marks = { 5: false, 7: true }
  const ids = [5, 6, 7]
  assert.deepEqual(gradeStats(ids, marks), { checked: 2, total: 3, correct: 1, wrong: [5] })
  assert.deepEqual(gradeStats(ids, { ...marks, 5: true, 6: false }), {
    checked: 3,
    total: 3,
    correct: 2,
    wrong: [6],
  })
  assert.equal(marks[5], false)
})

test('listening parses wrapped alternatives, groups of two, and optional units', () => {
  const short = parseAnswerKey(
    '1 45 cm(s) (long) / 0.45 m (long)\n2 & 3 in either order\n(a) map\n(the) (local) guide\n4 Blue\n/ Green',
    1,
    4,
    'listening'
  )
  assert.deepEqual(markAnswers(short, { 1: '45cm', 2: 'local guide', 3: 'map', 4: 'green' }), {
    1: true,
    2: true,
    3: true,
    4: true,
  })
  const wrapped = parseAnswerKey(
    'LISTENING SAMPLE TEST\nSECTION 1\n1. 2,500 / two thousand five\nhundred\n2. 2244 6677\n3 & 4. IN EITHER ORDER: A, D',
    1,
    4,
    'listening'
  )
  assert.deepEqual(markAnswers(wrapped, { 1: '2500', 2: '22446677', 3: 'D', 4: 'D' }), {
    1: true,
    2: true,
    3: true,
    4: false,
  })
  assert.equal(markAnswers(wrapped, { 1: 'two thousand five hundred' })[1], true)
  assert.equal(parseAnswerKey('1. blue\n3. green', 1, 3, 'listening'), null)
})
