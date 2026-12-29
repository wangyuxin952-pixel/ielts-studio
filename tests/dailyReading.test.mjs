import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { dailyReading } from '../src/dailyReading.ts'
import { entries, gradeDaily, optionPairs, validLength } from '../src/dailyBank.ts'

const size = (p) => p.lines.join(' ').trim().split(/\s+/).length
const groupTypes = new Set(dailyReading.flatMap((p) => p.groups.map((g) => g.type)))

test('the two academic sets contain six distinct passages at full reading length and 40 questions each', () => {
  assert.equal(dailyReading.length, 6)
  assert.equal(new Set(dailyReading.map((p) => p.title)).size, 6)
  for (const set of [1, 2]) {
    const ps = dailyReading.filter((p) => p.set === set)
    assert.deepEqual(
      ps.map((p) => p.part),
      [1, 2, 3]
    )
    assert.deepEqual(
      ps.map((p) => entries(p).length),
      [13, 13, 14]
    )
    const total = ps.reduce((n, p) => n + size(p), 0)
    assert.ok(total >= 2150 && total <= 2750)
    for (const p of ps) {
      assert.equal(p.id, 'dr' + ((set - 1) * 3 + p.part))
      assert.equal(p.kind, 'reading')
      const [min, max] = [
        [700, 800],
        [750, 900],
        [800, 950],
      ][p.part - 1]
      assert.ok(size(p) >= min && size(p) <= max, p.id)
    }
  }
  for (const type of [
    '判断题',
    '观点判断',
    '段落标题匹配',
    '信息匹配',
    '特征匹配',
    '句尾匹配',
    '单项选择',
    '多项选择',
    '句子填空',
    '摘要填空',
    '笔记填空',
    '表格填空',
    '流程填空',
    '图示标注',
    '简答题',
  ])
    assert.ok(groupTypes.has(type), type)
})

test('every reading item has a valid source, textual anchor, comparison and Chinese explanation', () => {
  for (const p of dailyReading) {
    const items = entries(p)
    assert.ok(items.filter(({ q }) => q.syntax).length >= 2, p.id)
    for (const { q, n, g } of items) {
      const label = p.id + ' Q' + n
      assert.ok(q.evidence.length && q.evidence.every((i) => Number.isInteger(i) && p.lines[i - 1]), label)
      const supporting = q.evidence.map((i) => p.lines[i - 1])
      assert.ok(q.quote?.length >= 8 && supporting.some((line) => line.includes(q.quote)), label)
      assert.equal(q.pair?.length, 2, label)
      assert.ok(
        q.pair.every(Boolean) &&
          supporting.some((line) => line.toLowerCase().includes(q.pair[1].toLowerCase())),
        label
      )
      assert.match(q.why, /[\u4e00-\u9fa5]/, label)
      assert.ok(q.stem && !/[\u4e00-\u9fa5]/.test(q.stem + g.instruction), label)
      const opts = optionPairs(g, q)
      if (opts.length) {
        assert.equal(opts.filter((x) => x.label === q.answer).length, 1, label)
        assert.equal(new Set(opts.map((o) => o.label)).size, opts.length, label)
      } else {
        assert.ok(g.limit, label)
        assert.ok(
          supporting.some((line) => line.toLowerCase().includes(q.answer.toLowerCase())),
          label
        )
        for (const answer of [q.answer, ...(q.alternatives || [])]) {
          assert.ok(validLength(answer, g), label)
          assert.ok(
            p.lines.some((line) => line.toLowerCase().includes(answer.toLowerCase())),
            label
          )
        }
      }
    }
  }
})

test('group layouts have all and only their own numbered blanks and valid heading and diagram pools', () => {
  for (const p of dailyReading)
    for (const g of p.groups) {
      const ids = entries(p)
        .filter((x) => x.g === g)
        .map((x) => x.n)
      if (g.context)
        assert.deepEqual(
          [...g.context.matchAll(/\{(\d+)\}/g)].map((m) => +m[1]),
          ids,
          p.id
        )
      if (g.type === '段落标题匹配') {
        assert.ok(g.options.length > g.qs.length)
        assert.equal(g.labels.length, g.options.length)
        assert.equal(new Set(g.qs.map((q) => q.answer)).size, g.qs.length)
      }
      if (g.diagram) {
        const svg = readFileSync(new URL('../public/drills/' + g.diagram, import.meta.url), 'utf8')
        assert.doesNotMatch(svg, /<script|\bonload=|href="https?:/i)
        for (const id of ids) assert.ok(svg.includes('>' + id + ' ___'))
      }
    }
})

test('the reading grading path accepts all 80 correct answers, rejects omissions and flags overlong words', () => {
  for (const p of dailyReading) {
    const sheet = entries(p),
      ids = sheet.map((e) => e.n)
    const answers = Object.fromEntries(sheet.map((e) => [e.n, e.q.answer]))
    assert.equal(gradeDaily(p, ids, answers).score, ids.length, p.id)
    assert.deepEqual(gradeDaily(p, ids, {}).wrong, ids, p.id)
    for (const { n, g, q } of sheet.filter((e) => e.g.limit)) {
      const over = Array(g.limit + 1)
        .fill(q.answer)
        .join(' ')
      assert.deepEqual(gradeDaily(p, [n], { [n]: over }).over, [n])
      for (const alt of q.alternatives || []) assert.equal(gradeDaily(p, [n], { [n]: alt }).score, 1)
    }
  }
})

test('the two correct moth observations are unordered, cannot earn duplicate marks or be retried in isolation', () => {
  const p = dailyReading.find((p) => p.id === 'dr5')
  const ids = [10, 11]
  assert.equal(gradeDaily(p, ids, { 10: 'E', 11: 'B' }).score, 2)
  assert.equal(gradeDaily(p, ids, { 10: 'B', 11: 'B' }).score, 1)
  assert.equal(gradeDaily(p, [10], { 10: 'B' }), undefined)
})
