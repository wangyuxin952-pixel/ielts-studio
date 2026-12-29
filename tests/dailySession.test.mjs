import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { units, entries, gradeDaily } from '../src/dailyBank.ts'
import { timing } from '../src/dailyTimings.ts'
import { attemptKey, updateAttempt, expireAttempts } from '../src/papers.ts'
import { mistakes, observations, retryIds, statusOf } from '../src/review.ts'
import { recommendations } from '../src/recommend.ts'
import { empty } from '../src/model.ts'

const named = (id) => units.find((x) => x.id === id)
const start = (paperId = 'dr1', values = {}) => ({
  id: 'one',
  paperId,
  mode: 'timed',
  started: 1000,
  deadline: 1201000,
  questionIds: entries(named(paperId)).map((x) => x.n),
  values,
})
const key = attemptKey('one')
test('expired daily work grades only saved answers and cannot be submitted twice', () => {
  const a = start('dr1', { answers: { 1: 'TRUE', 6: 'mesh' } })
  const data = { [key]: a }
  const done = expireAttempts(data, 1300000)
  assert.equal(done[key].done, a.deadline)
  assert.equal(done[key].score, 2)
  assert.equal(done[key].total, 13)
  assert.equal(done.logs.length, 1)
  assert.equal(statusOf(done[key]), '已判分')
  assert.deepEqual(updateAttempt(done, 'one', {}, {}, true), {})
  assert.deepEqual(expireAttempts(done, 1300000), {})
  const late = updateAttempt(data, 'one', { answers: {} }, { score: 99 }, true, 1300000)
  assert.equal(late[key].score, 2)
})
test('an unordered task stays together on targeted retry and a reattempt never changes first exposure', () => {
  const u = named('dr5'),
    e = entries(u).find((x) => x.g.unordered)
  const a = { ...start(u.id), questionIds: e.group }
  const data = updateAttempt({ [key]: a }, 'one', { answers: { [e.n]: e.q.answer } }, {}, true, 5000)
  const due = mistakes(observations(data))
  assert.equal(due.length, 1)
  assert.deepEqual(retryIds(due), e.group)
  const retry = { ...a, id: 'two', retry: true, mode: 'study', started: 6000, deadline: undefined }
  const result = updateAttempt(
    { ...data, [attemptKey('two')]: retry },
    'two',
    { answers: Object.fromEntries(entries(u).map((x) => [x.n, x.q.answer])) },
    {},
    true,
    8000
  )
  const rows = observations({ ...data, ...result })
  assert.equal(rows.filter((r) => r.first).length, 2)
  assert.equal(rows.filter((r) => r.mode === 'retry' && r.correct && !r.first).length, 2)
})
test('assisted and interrupted playback are separated from timed first attempts', () => {
  const a = start('dl1')
  for (const mode of ['study', 'timed']) {
    const result = updateAttempt(
      { [key]: { ...a, mode } },
      'one',
      { audioInterrupted: mode === 'timed' },
      {},
      true,
      5000
    )
    assert.equal(observations(result).filter((r) => r.mode === 'assisted').length, 10)
  }
})
test('the dashboard opens daily recommendations and prioritises saved work', () => {
  const tasks = ['reading', 'listening'].map((k) => ({ k, done: false, label: k, act() {} }))
  const s = empty(),
    links = []
  s.plan.minutes = 40
  s.plan.paused = []
  recommendations(s, tasks, (url) => links.push(url)).cards.forEach((c) => c.act())
  assert.deepEqual(new Set(links), new Set(['reading/daily/start-dr1', 'listening/daily/start-dl1']))
  s.practice = { [key]: start() }
  recommendations(s, tasks, (url) => links.push(url)).cards[0].act()
  assert.equal(links.at(-1), 'reading/papers/try-one')
})
test('all eight original tracks, sentence timings and labelled diagrams are packaged', () => {
  const totals = [0, 0]
  for (const u of units) {
    for (const g of u.groups)
      if (g.diagram)
        assert.match(readFileSync(new URL('../public/drills/' + g.diagram, import.meta.url), 'utf8'), /<svg/)
    if (u.kind !== 'listening') continue
    const info = timing[u.id]
    const data = readFileSync(new URL('../public/drills/' + u.id + '.mp3', import.meta.url))
    assert.equal(info.lines.length, u.lines.length)
    assert.ok(info.voices.length === new Set(u.speakers).size)
    assert.ok(Math.abs(data.length / 6000 - info.duration) < 1, u.id)
    for (const [i, [a, b]] of info.lines.entries())
      assert.ok(
        a >= 0 && a < b && b <= info.duration && (!i || info.lines[i - 1][1] <= a),
        u.id + ' line ' + (i + 1)
      )
    totals[u.set - 1] += info.duration + 60
  }
  for (const seconds of totals) assert.ok(seconds > 26 * 60 && seconds < 33 * 60, String(seconds))
})
