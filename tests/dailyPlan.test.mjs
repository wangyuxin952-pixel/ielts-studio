import assert from 'node:assert/strict'
import test from 'node:test'
import {
  camListening,
  dailyPick,
  defaultReserved,
  inventory,
  noFiles,
  readingPool,
  reserves,
  sectionIds,
} from '../src/dailyPlan.ts'
import { startExam } from '../src/exam.ts'
import { attemptKey, isGeneral } from '../src/papers.ts'
import { questionRange } from '../src/paperGrading.ts'
import { attemptPaper, findPaper, idsFor, skillOf } from '../src/review.ts'

const all = {
  read: new Set(['c8', 'c9', 'c10', 'rtext']),
  parts: new Set(camListening.flatMap((p) => [1, 2, 3, 4].map((part) => p.id + ':' + part))),
}
const unlocked = { reservedPapers: [] }
const official = { read: new Set(['rtext']), parts: new Set() }
const now = Date.now() - 1000
const attempt = (id, paperId, options = {}) => ({
  [attemptKey(id)]: { id, paperId, started: now - 60000, done: now, mode: 'timed', values: {}, ...options },
})
const marks = (ids, correct = 0) => ({
  marks: Object.fromEntries(ids.map((n, i) => [n, i < correct])),
})

test('without local material the complete original units are available in exam order', () => {
  for (const [kind, prefix, count] of [
    ['reading', 'dr', 6],
    ['listening', 'dl', 8],
  ]) {
    const data = {}
    for (let i = 1; i <= count; i++) {
      const { selected, pool, weak } = dailyPick(data, kind, noFiles)
      assert.equal(pool.length, count)
      assert.equal(selected.paper.id, prefix + i)
      assert.equal(selected.origin, '原创仿真题')
      assert.equal(selected.seen, false)
      assert.equal(weak, undefined)
      Object.assign(data, attempt(String(i), selected.paper.id, { done: now - (count - i) * 1000 }))
    }
    const repeat = dailyPick(data, kind, noFiles)
    assert.equal(repeat.selected.paper.id, prefix + '1')
    assert.equal(repeat.selected.seen, true)
    assert.match(repeat.reason, /回顾/)
  }
})

test('complete academic passages retain source numbers, including first/last-only official papers', () => {
  const pool = inventory(unlocked, 'reading', all).filter((x) => x.paper.doc !== 'original')
  assert.equal(pool.length, 34)
  assert.equal(pool.length, readingPool.length)
  assert.equal(new Set(pool.map((x) => x.url)).size, pool.length)
  for (const id of ['c8-3-r-p2', 'c9-3-r-p3', 'c10-1-r-p3', 'c10-2-r-p2', 'c10-3-r-p1']) {
    assert.ok(!pool.some((x) => x.paper.id === id))
  }
  for (const { paper, origin, part, ids, skills, url } of pool) {
    assert.equal(isGeneral(paper), false)
    assert.equal(paper.minutes, 20)
    assert.equal(part, paper.part)
    assert.equal(origin, paper.doc === 'rtext' ? '官方样题' : '剑桥真题')
    assert.deepEqual(ids, questionRange([1, 14, 27][part - 1], [13, 26, 40][part - 1]))
    assert.deepEqual(skills, [...new Set(ids.map((n) => skillOf(paper, n)))])
    assert.equal(url, 'reading/papers/start-' + paper.id)
  }
  assert.deepEqual(
    pool.filter((x) => x.paper.doc === 'rtext').map((x) => x.skills),
    [
      ['判断题', '笔记填空', '简答题'],
      ['观点判断', '多项选择', '摘要填空'],
      ['单项选择', '信息匹配', '多项选择'],
    ]
  )
  const partial = inventory(unlocked, 'reading', { ...noFiles, read: new Set(['c8-3-r-p3']) })
  assert.deepEqual(
    partial.filter((x) => x.paper.doc === 'c8').map((x) => x.part),
    [3]
  )
})

test('only configured sections with all ten original questions are offered, keeping full papers unchanged', () => {
  const pool = inventory(unlocked, 'listening', all).filter((x) => x.origin === '剑桥真题')
  assert.equal(pool.length, 46)
  assert.equal(new Set(pool.map((x) => x.url)).size, pool.length)
  for (const { paper, part, ids, skills, url } of pool) {
    assert.equal(paper.part, part)
    assert.deepEqual(ids, questionRange(part * 10 - 9, part * 10))
    assert.deepEqual(idsFor(paper), ids)
    assert.deepEqual(sectionIds(paper, part), ids)
    assert.deepEqual(skills, ['Part ' + part])
    assert.equal(url, 'listening/daily/start-' + paper.id + '/p' + part)
    const full = findPaper(paper.id)
    assert.equal(full.part, undefined)
    const resumed = attemptPaper(full, { section: part, questionIds: ids })
    assert.equal(resumed.part, part)
    assert.deepEqual(idsFor(resumed), ids)
  }
  for (const [id, part] of [
    ['c8-4-l', 3],
    ['c10-4-l', 2],
  ]) {
    const paper = findPaper(id)
    assert.deepEqual(sectionIds(paper, part), [])
    assert.deepEqual(sectionIds({ ...paper, questionIds: questionRange(1, 40) }, part), [])
  }
  for (const bad of [-1, 0, 2.5, 5, NaN]) assert.deepEqual(sectionIds(camListening[0], bad), [])
  assert.deepEqual(sectionIds(findPaper('l-full'), 1), [])
  const one = inventory(unlocked, 'listening', { ...noFiles, parts: new Set(['c8-4-l:4']) })
  assert.deepEqual(
    one.filter((x) => x.origin === '剑桥真题').map((x) => x.part),
    [4]
  )
})

test('reserved sets and an ongoing mock stay out of both subjects even when all files are available', () => {
  assert.deepEqual(reserves({}), defaultReserved)
  assert.ok(defaultReserved.includes('c8-1'))
  const active = { ...unlocked, ...startExam({}, 'c8-1', 'run', now) }
  for (const kind of ['reading', 'listening']) {
    const includes = (data, id) => inventory(data, kind, all).some((x) => x.paper.id.startsWith(id + '-'))
    assert.ok(!includes({}, 'c8-1'))
    assert.ok(includes(unlocked, 'c8-1'))
    assert.ok(!includes(active, 'c8-1'))
    assert.ok(includes(active, 'c8-2'))
    assert.ok(!includes({ reservedPapers: ['c8-2'] }, 'c8-2'))
  }
})

test('whole papers, passages, individual blocks, submissions and drafts share exposure by source question', () => {
  const data = {
    ...unlocked,
    ...attempt('full', 'r-full'),
    ...attempt('block', 'c8-1-r-q14'),
    ...attempt('draft', 'c8-2-r-p3', { done: undefined }),
    ...attempt('clip', 'c8-1-l', { section: 3, questionIds: questionRange(21, 30) }),
    ...attempt('old', 'c8-2-l', { section: 2 }),
    ...attempt('whole', 'c9-1-l'),
    ...attempt('retry', 'c10-1-l', { retry: true, questionIds: [35] }),
  }
  const seen = (kind, id) =>
    inventory(data, kind, all)
      .filter((x) => x.paper.id.startsWith(id) && x.seen)
      .map((x) => x.part)
  assert.deepEqual(seen('reading', 'r-p'), [1, 2, 3])
  assert.deepEqual(seen('reading', 'c8-1-r'), [2])
  assert.deepEqual(seen('reading', 'c8-2-r'), [3])
  assert.deepEqual(seen('listening', 'c8-1-l'), [3])
  assert.deepEqual(seen('listening', 'c8-2-l'), [2])
  assert.deepEqual(seen('listening', 'c9-1-l'), [1, 2, 3, 4])
  assert.deepEqual(seen('listening', 'c10-1-l'), [4])
})

test('alternate sources and follow the actual last part, even after an out-of-order submission', () => {
  const first = dailyPick(unlocked, 'reading', all)
  assert.equal(first.selected.paper.id, 'dr1')
  const data = { ...unlocked, ...attempt('a', 'dr2', { done: now - 5000 }) }
  const next = dailyPick(data, 'reading', all)
  assert.equal(next.selected.origin, '剑桥真题')
  assert.equal(next.selected.part, 3)
  const third = dailyPick(
    {
      ...data,
      ...attempt('b', next.selected.paper.id, { started: now - 80000, done: now - 1000 }),
      ...attempt('c', 'dr2', { retry: true }),
    },
    'reading',
    all
  )
  assert.equal(third.selected.paper.id, 'dr1')
  const listening = dailyPick({ ...unlocked, ...attempt('d', 'dl1') }, 'listening', all)
  assert.equal(listening.selected.origin, '剑桥真题')
  assert.equal(listening.selected.part, 2)
  assert.equal(dailyPick(attempt('e', 'c8-1-l', { section: 3 }), 'listening', all).selected.paper.id, 'dl4')
})

test('weakness uses only timed first answers over the latest fourteen local dates, with five as the minimum', () => {
  const at = (delta) => {
    const d = new Date()
    d.setDate(d.getDate() + delta)
    return d.getTime()
  }
  const values = marks(questionRange(1, 5), 2)
  const weak = (opts) => dailyPick(attempt('a', 'dr1', { values, ...opts }), 'reading', official).weak
  for (const opts of [
    { done: at(-14) },
    { done: at(1) },
    { done: undefined },
    { mode: 'study' },
    { interrupted: true },
    { retry: true },
    { values: marks(questionRange(1, 4)) },
    { values: marks(questionRange(1, 5), 5) },
  ])
    assert.equal(weak(opts), undefined)
  const old = attempt('first', 'dr1', { values, done: at(-14) })
  assert.equal(
    dailyPick({ ...old, ...attempt('later', 'dr1', { values }) }, 'reading', official).weak,
    undefined
  )
  const pick = dailyPick(attempt('a', 'dr1', { values, done: at(-13) }), 'reading', official)
  assert.equal(pick.weak.label, '判断题')
  assert.equal(pick.weak.total, 5)
  assert.equal(pick.weak.correct, 2)
  assert.equal(pick.selected.paper.id, 'r-p1')
  assert.match(pick.reason, /判断题.*14.*2\/5/)
})

test('an eligible weaker skill takes precedence, with section-level listening history and no cross-subject leakage', () => {
  const data = {
    ...unlocked,
    ...attempt('a', 'dl1', { values: marks(questionRange(1, 10), 7) }),
    ...attempt('b', 'c8-1-l', {
      section: 3,
      questionIds: questionRange(21, 30),
      values: marks(questionRange(21, 30), 2),
    }),
    ...attempt('c', 'dl2', { values: marks(questionRange(1, 4)) }),
  }
  const { selected, weak } = dailyPick(data, 'listening', all)
  assert.equal(weak.label, 'Part 3')
  assert.equal(weak.total, 10)
  assert.equal(selected.part, 3)
  assert.equal(selected.seen, false)
  assert.equal(dailyPick(data, 'reading', all).weak, undefined)
})

test('an original flow-chart weakness finds Cambridge terminology, then yields to unseen work', () => {
  const data = {
    ...unlocked,
    ...attempt('first', 'dr4', { values: marks(questionRange(6, 10), 2) }),
  }
  const match = dailyPick(data, 'reading', all)
  assert.equal(match.weak.label, '流程填空')
  assert.equal(match.selected.paper.id, 'c9-1-r-p3')
  Object.assign(data, attempt('whole', 'c9-1-r'))
  const next = dailyPick(data, 'reading', all)
  assert.equal(next.selected.seen, false)
  assert.notEqual(next.selected.paper.id, 'c9-1-r-p3')
  assert.ok(!next.reason.includes('流程填空'))
})
