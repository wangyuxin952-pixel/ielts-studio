import { test } from 'node:test'
import { readFileSync, readdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { reading, listening } from '../src/lessons.ts'
const words = JSON.parse(readFileSync('src/words.json', 'utf8'))
test('all system words have a translation, pronunciation, stable ID and level', () => {
  assert.equal(new Set(words.map((w) => w.id)).size, 3000)
  assert.equal(words.length, 3000)
  for (const level of [1, 2, 3, 4, 5]) assert.equal(words.filter((w) => w.level === level).length, 600)
  for (const w of words) {
    assert.ok(w.phonetic && /[一-龥]/.test(w.zh) && w.topic && w.word, w.id)
    if (w.example) {
      assert.ok(w.translation && w.collocation && w.synonym)
      assert.ok(w.example.toLowerCase().includes(w.word.toLowerCase()))
    }
  }
})
test('all dictionary entries match the two-letter index and contain Chinese', () => {
  let size = 0
  for (const file of readdirSync('public/dict').filter((f) => f.endsWith('.json'))) {
    for (const [term, v] of Object.entries(JSON.parse(readFileSync('public/dict/' + file)))) {
      assert.equal(
        term
          .replace(/[^a-z]/g, '')
          .slice(0, 2)
          .padEnd(2, '_') + '.json',
        file
      )
      assert.ok(/[一-龥]/.test(v.zh), term)
      size++
    }
  }
  assert.ok(size >= 100000)
})
test('mock pairs and answer evidence are present', () => {
  assert.equal(reading.length, listening.length)
  for (const lesson of [...reading, ...listening])
    for (const q of lesson.qs) {
      assert.ok(q.answer && q.why && lesson.lines[q.line - 1], lesson.id + ' ' + q.stem)
      if (q.choices) assert.ok(q.choices.includes(q.answer))
    }
})
