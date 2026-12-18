import { test } from 'node:test'
import assert from 'node:assert/strict'
import { day, empty, merge, norm, offset, progress, stats, validate } from '../src/model.ts'

// Build dates in the host's timezone, since review days follow local time.
const noon = (d) => +new Date(2028, 1, d, 12)
const word = (id, zh = '例词') => ({ id, word: id, zh })
const attempt = (id, d, patch = {}) => ({
  id,
  wordId: 'address',
  at: noon(d),
  library: 'system',
  mode: 'card',
  correct: true,
  ...patch,
})

test('same word has independent due dates, weak skills and counts across both libraries', () => {
  const system = [attempt('s1', 1, { rating: 3 }), attempt('s2', 8, { rating: 2 })]
  const mine = [
    attempt('p1', 1, { library: 'mine', rating: 1, correct: false }),
    attempt('p2', 2, { library: 'mine', mode: 'listen', correct: false }),
  ]
  const both = progress([...system, ...mine])
  assert.deepEqual(both.system, progress(system).system)
  assert.deepEqual(both.mine, progress(mine).mine)
  assert.equal(both.system.address.due, '2028-02-22')
  assert.equal(both.mine.address.due, '2028-02-03')
  assert.deepEqual(both.mine.address.weak, ['card', 'listen'])
  assert.equal(both.system.address.errors, 0)
  assert.equal(both.mine.address.errors, 2)
  assert.equal(stats([word('address')], both.system, '2028-02-15').due.length, 0)
  assert.equal(stats([word('address')], both.mine, '2028-02-15').due.length, 1)
  assert.equal(stats([], both.mine, '2028-02-15').due.length, 0)
})

test('learning, same-day practice, later success and lapse follow calendar review intervals', () => {
  const events = []
  function check(at, patch, rank, due) {
    events.push(attempt(String(events.length), at, patch))
    const p = progress(events).system.address
    assert.equal(p.rank, rank)
    assert.equal(p.due, due)
    assert.equal(p.times, events.length)
    assert.equal(p.first, noon(1))
  }
  check(1, { rating: 2 }, 1, '2028-02-04')
  check(1, { mode: 'meaning' }, 1, '2028-02-04')
  check(4, { mode: 'english' }, 2, '2028-02-11')
  check(11, { mode: 'spell' }, 3, '2028-02-25')
  check(25, { mode: 'listen' }, 4, '2028-03-26')
  check(55, { mode: 'listen' }, 4, '2028-04-25')
  check(85, { mode: 'listen', correct: false }, 0, '2028-04-26')
  check(85, { mode: 'meaning' }, 0, '2028-04-26')
  assert.deepEqual(progress(events).system.address.weak, ['listen'])
  check(86, { mode: 'listen' }, 1, '2028-04-29')
  assert.deepEqual(progress(events).system.address.weak, [])
  assert.equal(progress(events).system.address.errors, 1)
})

test('stats ignore incomplete and deleted entries, count each word once and sort overdue first', () => {
  const words = [word('address'), word('ability'), word('absent'), word('fresh'), word('draft', ' ')]
  const events = [
    attempt('a', 1, { wordId: 'ability', rating: 0, correct: false }),
    attempt('b', 1, { wordId: 'absent', rating: 3 }),
    attempt('c', 4, { wordId: 'removed' }),
    attempt('d', 8, { wordId: 'absent' }),
    attempt('e', 8, { wordId: 'address', mode: 'spell', correct: false }),
    attempt('f', 8, { wordId: 'address', mode: 'spell', correct: false }),
  ]
  const p = progress(events).system
  const today = stats(words, p, day(noon(8)))
  assert.equal(today.studied.length, 3)
  assert.equal(today.todayNew, 1)
  assert.equal(today.todayReview, 1)
  assert.equal(today.mastered, 1)
  assert.deepEqual(today.fresh, [word('fresh')])
  assert.deepEqual(
    stats(words, p, day(noon(9))).due.map((w) => w.id),
    ['ability', 'address']
  )
  assert.deepEqual(p.address.weak, ['spell'])
})

test('merge keeps tombstones and newer edits, retains independent changes and deduplicates event IDs', () => {
  const a = empty(),
    b = empty()
  const first = attempt('a', 1),
    second = attempt('b', 2, { library: 'mine' }),
    third = attempt('c', 3)
  const report = {
    id: 'r1',
    at: noon(2),
    library: 'system',
    mode: 'mixed',
    kind: 'test',
    total: 5,
    hits: 4,
    wrong: ['market'],
  }
  a.history = [first, third]
  b.history = [first, second]
  a.reports = [report]
  b.reports = [report]
  a.mine.x = { ...word('x'), changed: 4, removed: true }
  b.mine.x = { ...word('x'), changed: 2 }
  a.mine.y = { ...word('y', '旧释义'), changed: 1 }
  b.mine.y = { ...word('y', '新释义'), changed: 3 }
  b.mine.z = { ...word('z'), changed: 2 }
  a.plan.system = 12
  a.clocks.plan = 5
  b.plan.system = 20
  b.clocks.plan = 4
  a.practice.logs = [{ at: 20, title: 'A', kind: 'reading' }]
  a.clocks['p:logs'] = 20
  b.practice.logs = [{ at: 30, title: 'B', kind: 'listening' }, ...a.practice.logs]
  b.clocks['p:logs'] = 30
  a.resume.mine = { id: 'p', ids: ['y'], library: 'mine', kind: 'learn', mode: 'card', seconds: 0 }
  a.clocks['r:mine'] = 10
  b.resume.mine = null
  b.clocks['r:mine'] = 12
  b.practice.sessionsystem = 'progress'
  b.clocks['p:sessionsystem'] = 12
  const original = structuredClone([a, b])
  const next = merge(a, b)
  assert.deepEqual([a, b], original)
  assert.deepEqual(next.history, [first, second, third])
  assert.deepEqual(next.reports, [report])
  assert.deepEqual(next.mine, { x: a.mine.x, y: b.mine.y, z: b.mine.z })
  assert.equal(next.plan.system, 12)
  assert.equal(next.resume.mine, null)
  assert.equal(next.practice.sessionsystem, 'progress')
  assert.deepEqual(next.practice.logs, b.practice.logs)
  assert.equal(validate(next), true)
  assert.deepEqual(merge(b, a), next)
  assert.deepEqual(merge(next, b), next)
  assert.deepEqual(merge(a, next), next)
})

test('backup format accepts clean JSON round trips and rejects broken versions, entries or task lists', () => {
  const valid = empty()
  valid.mine.p = { ...word('p'), changed: 100 }
  valid.history = [attempt('s', 1)]
  assert.equal(validate(JSON.parse(JSON.stringify(valid))), true)
  for (const invalid of [
    null,
    {},
    { ...valid, v: 2 },
    { ...valid, history: {} },
    { ...valid, mine: { p: { ...word('p'), changed: 'not a timestamp' } } },
    { ...valid, history: [attempt('e', 1, { library: 'both' })] },
    { ...valid, history: [attempt('e', 1, { mode: 'unknown' })] },
    { ...valid, plan: { ...valid.plan, system: -1 } },
    { ...valid, plan: { ...valid.plan, order: ['unknown'] } },
    { ...valid, practice: { logs: {} } },
  ])
    assert.equal(validate(invalid), false)
})

test('import normalization preserves phrase boundaries and calendar offsets cross years and leap days', () => {
  assert.equal(norm('  In   TERMS\tof '), 'in terms of')
  assert.equal(offset(1, noon(28)), '2028-02-29')
  assert.equal(offset(1, +new Date(2027, 11, 31, 23, 50)), '2028-01-01')
})

test('notes and essay revisions survive merging, including deletions', () => {
  const a = empty(),
    b = empty()
  a.practice = {
    notes: [
      { at: 1, text: 'old' },
      { at: 2, text: 'mine' },
    ],
    versions: [{ at: 4, text: 'one' }],
  }
  b.practice = { removedNotes: [1], notes: [{ at: 3, text: 'other' }], versions: [{ at: 5, text: 'two' }] }
  a.clocks = { 'p:notes': 2, 'p:versions': 4 }
  b.clocks = { 'p:notes': 3, 'p:versions': 5, 'p:removedNotes': 3 }
  const m = merge(a, b)
  assert.deepEqual(
    m.practice.notes.map((n) => n.at),
    [3, 2]
  )
  assert.deepEqual(
    m.practice.versions.map((n) => n.at),
    [5, 4]
  )
  assert.deepEqual(merge(b, a), m)
  assert.deepEqual(merge(m, b), m)
})

test('incomplete backup data cannot override the current plan and study history', () => {
  for (const patch of [
    { practice: { logs: [null] } },
    { time: { abc: 'no' } },
    { plan: { ...empty().plan, group: 0 } },
    { resume: { mine: { bogus: true } } },
    { history: [{ ...attempt('bad', 1), correct: null }] },
  ])
    assert.equal(validate({ ...empty(), ...patch }), false)
})
