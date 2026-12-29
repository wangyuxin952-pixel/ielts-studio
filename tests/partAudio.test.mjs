import test from 'node:test'
import assert from 'node:assert/strict'
import {
  completePart,
  confirmedParts,
  identity,
  overlap,
  timeInput,
  timeText,
  validSlice,
  validation,
} from '../src/partAudio.ts'

test('section offsets parse minutes or seconds and round-trip at player precision', () => {
  for (const [input, value] of [
    ['04:12.750', 252.75],
    ['2：06', 126],
    ['61.25', 61.25],
    ['90:00', 5400],
    ['00:00', 0],
  ]) {
    assert.equal(timeInput(input), value)
    assert.equal(timeInput(timeText(value)), value)
  }
  for (const value of ['', '-10', 'NaN', '2:60', '1:02:10', '1:10e3', '1.23456'])
    assert.ok(Number.isNaN(timeInput(value)))
})
test('only valid non-overlapping ranges on present tracks can be confirmed', () => {
  const a = { track: 0, start: 0, end: 30 },
    b = { track: 0, start: 30, end: 45 },
    c = { track: 1, start: 0, end: 30 }
  const lengths = [45, 30]
  assert.equal(overlap(a, b), false)
  assert.equal(validation({ 1: a, 2: b, 3: c }, lengths), '')
  assert.match(validation({ 1: a, 2: { ...b, start: 29 } }, lengths), /重叠/)
  assert.match(validation({ 2: { ...b, end: 46 } }, lengths), /Part 2/)
  for (const change of [
    { start: -1 },
    { start: NaN },
    { end: Infinity },
    { end: 0 },
    { start: 29.9 },
    { track: 3 },
    { track: 0.4 },
  ]) {
    assert.equal(validSlice({ ...a, ...change }, lengths), false)
  }
})
test('incomplete Cambridge sections and offered partial sets stay out of the full ten-question queue', () => {
  const paper = { kind: 'listening', first: 1, last: 40 }
  for (const n of [1, 2, 3, 4]) assert.equal(completePart(paper, n), true)
  for (const n of [0, 1.5, 5]) assert.equal(completePart(paper, n), false)
  for (const [section, from, to] of [
    [3, 27, 30],
    [2, 11, 20],
  ]) {
    const partial = {
      ...paper,
      questionIds: Array.from({ length: 40 }, (_, i) => i + 1).filter((i) => i < from || i > to),
    }
    assert.deepEqual(
      [1, 2, 3, 4].filter((n) => completePart(partial, n)),
      [1, 2, 3, 4].filter((n) => n !== section)
    )
  }
  assert.equal(completePart({ ...paper, first: 2 }, 1), false)
  assert.equal(completePart({ ...paper, kind: 'reading' }, 1), false)
})
test('only decoder-checked parts with all ten questions are offered', () => {
  const paper = { kind: 'listening', first: 1, last: 32 }
  const part2 = { track: 0, start: 5, end: 35 }
  const confirmed = { 2: part2, 4: { track: 1, start: 0, end: 6 } }
  assert.deepEqual(confirmedParts(paper, confirmed, [35, 6]), [2])
  for (const lengths of [[], [35], [Infinity, 6], [35, NaN], [35, 5], [34, 6]])
    assert.deepEqual(confirmedParts(paper, confirmed, lengths), [])
  assert.deepEqual(confirmedParts(paper, { 1: { track: 0, start: 4, end: 10 }, 2: part2 }, [35]), [])
})

test('track identity separates file order, name, size and modification dates', () => {
  const x = { name: '1.wav', size: 3, lastModified: 1 },
    y = { ...x, name: '2.wav' }
  assert.notEqual(identity([x, y]), identity([y, x]))
  assert.notEqual(identity([x, y]), identity([x, { ...y, size: 4 }]))
  assert.notEqual(identity([x, y]), identity([x, { ...y, lastModified: 2 }]))
})
