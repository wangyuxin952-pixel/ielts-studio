import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dailyListening } from '../src/dailyListening.ts'
import { entries, gradeDaily, optionPairs, validLength } from '../src/dailyBank.ts'

test('two original listening sets have ten questions per part and fixed speaker roles', () => {
  assert.equal(dailyListening.length, 8)
  for (const set of [1, 2]) {
    const units = dailyListening.filter((u) => u.set === set)
    assert.deepEqual(
      units.map((u) => u.part),
      [1, 2, 3, 4]
    )
    for (const u of units) {
      assert.equal(u.kind, 'listening')
      assert.equal(u.id, 'dl' + ((set - 1) * 4 + u.part))
      assert.equal(entries(u).length, 10)
      const words = u.lines.join(' ').trim().split(/\s+/).length
      assert.ok(words >= 820 && words <= 920, u.id)
      assert.equal(u.lines.length, u.speakers.length)
      assert.deepEqual(
        [...new Set(u.speakers)].sort(),
        u.part === 1 ? [0, 1] : u.part === 3 ? [0, 1, 2] : [0]
      )
      assert.ok(entries(u).filter(({ q }) => q.syntax).length >= 2)
    }
  }
})

test('transcript citations, explanations and numbered answer fields follow the listening order', () => {
  for (const u of dailyListening) {
    let last = 0
    for (const { q, n, g } of entries(u)) {
      const label = u.id + ' Q' + n
      const support = q.evidence.map((i) => u.lines[i - 1])
      assert.ok(support.length && support.every(Boolean), label)
      const anchor = u.lines.findIndex((line) => line.includes(q.quote)) + 1
      assert.ok(q.evidence.includes(anchor) && anchor >= last, label)
      last = anchor
      assert.ok(
        q.pair.length === 2 && support.some((line) => line.toLowerCase().includes(q.pair[1].toLowerCase())),
        label
      )
      assert.match(q.why, /[\u4e00-\u9fff]/, label)
      assert.doesNotMatch(q.stem + g.instruction + (g.context || ''), /[\u4e00-\u9fff]/, label)
      const opts = optionPairs(g, q)
      if (opts.length) assert.equal(opts.filter((o) => o.label === q.answer).length, 1, label)
      else {
        assert.ok(g.limit && g.context, label)
        for (const a of [q.answer, ...(q.alternatives || [])]) assert.ok(validLength(a, g), label)
        if (!/^\d+$/.test(q.answer))
          assert.ok(
            support.some((line) => line.toLowerCase().includes(q.answer.toLowerCase())),
            label
          )
      }
    }
    for (const g of u.groups) {
      if (g.context)
        assert.deepEqual(
          [...g.context.matchAll(/\{(\d+)\}/g)].map((r) => Number(r[1])),
          entries(u)
            .filter((t) => t.g === g)
            .map((t) => t.n)
        )
      if (g.diagram) {
        const svg = readFileSync(new URL('../public/drills/' + g.diagram, import.meta.url), 'utf8')
        assert.doesNotMatch(svg, /<script|\bonload=|href="https?:/i)
        for (const marker of g.labels) assert.ok(svg.includes('>' + marker + '</text>'))
      }
    }
  }
})

test('listening accepts all published variants and prevents double credit within a choice group', () => {
  for (const u of dailyListening) {
    const sheet = entries(u),
      ids = sheet.map((t) => t.n)
    const answers = Object.fromEntries(sheet.map(({ q, n }) => [n, q.answer]))
    assert.equal(gradeDaily(u, ids, answers).score, 10)
    assert.equal(gradeDaily(u, ids, {}).score, 0)
    for (const { q, n, g, group } of sheet) {
      for (const a of q.alternatives || []) assert.equal(gradeDaily(u, ids, { ...answers, [n]: a }).score, 10)
      if (g.limit) assert.ok(gradeDaily(u, ids, { ...answers, [n]: 'two extra words' }).over.includes(n))
      if (g.unordered && n === group[0]) {
        const [a, b] = group
        assert.equal(gradeDaily(u, group, { [a]: answers[b], [b]: answers[a] }).score, 2)
        assert.equal(gradeDaily(u, group, { [a]: answers[b], [b]: answers[b] }).score, 1)
        assert.equal(gradeDaily(u, [a], answers), undefined)
      }
    }
  }
})
