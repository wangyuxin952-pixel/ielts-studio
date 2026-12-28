import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  withContext,
  skillsOf,
  skillText,
  matchesTag,
  mergeSources,
  sourcesOf,
  hasContext,
} from '../src/wordTags.ts'
import { empty, validate, progress } from '../src/model.ts'

const read = (file) => JSON.parse(readFileSync(new URL('../src/' + file, import.meta.url), 'utf8'))
const original = read('words.json')
const notes = read('vocabulary.json')
const system = withContext(original, notes)

test('curated words add bilingual examples and collocations without changing library IDs or levels', () => {
  assert.equal(system.length, original.length)
  const ids = (words) => words.map(({ id, word, level }) => [id, word, level])
  assert.deepEqual(ids(system), ids(original))
  assert.ok(system.filter(hasContext).length >= 200)
  assert.ok(system.filter((w, i) => hasContext(w) && !original[i].example).length >= 100)
  assert.equal(system.filter(hasContext).length, Object.keys(notes).length)
  const examples = new Set()
  for (const word of system.filter(hasContext)) {
    assert.match(word.example, new RegExp('\\b' + word.word + '\\b', 'i'), word.word)
    assert.match(word.translation, /[\u4e00-\u9fff]/)
    assert.match(word.usage, /读|写/)
    assert.ok(word.collocation.includes(word.word) || word.collocation.toLowerCase().includes(word.word))
    assert.notEqual(word.synonym.toLowerCase(), word.word.toLowerCase())
    assert.ok(!examples.has(word.example))
    examples.add(word.example)
  }
})

test('older entries infer multiple skills while manual corrections including an empty list take precedence', () => {
  const old = { source: '剑桥 10 阅读 / Listening Test 1' }
  assert.deepEqual(skillsOf(old), ['reading', 'listening'])
  assert.deepEqual(skillsOf({ source: '自主添加' }), [])
  assert.deepEqual(skillsOf({ source: 'Task 2 / speaking' }), ['writing', 'speaking'])
  assert.equal(skillText({ ...old, skills: ['writing', 'speaking'] }), '写作、口语')
  assert.ok(matchesTag({ ...old, skills: [] }, 'none', ''))
  assert.ok(!matchesTag({ ...old, skills: [] }, 'reading', ''))
})

test('sources filter independently and preserve distinct labels that share a prefix', () => {
  const source = mergeSources('阅读 10 / BBC', '阅读 1 / BBC')
  assert.deepEqual(sourcesOf(source), ['阅读 10', 'BBC', '阅读 1'])
  assert.ok(matchesTag({ source }, 'reading', 'BBC'))
  assert.ok(!matchesTag({ source }, 'listening', 'BBC'))
  assert.ok(!matchesTag({ source }, 'reading', '阅读'))
  assert.ok(matchesTag({}, 'none', '自主添加'))
})

test('same spelling in both libraries preserves independent contents and progress across backup round trips', () => {
  const state = empty()
  const sample = system.find((w) => w.word === 'social')
  const original = sample.zh
  const mine = {
    ...sample,
    id: 'personal:social',
    changed: 12,
    source: '听力',
    skills: ['listening'],
    zh: '我的释义',
  }
  state.mine[mine.id] = mine
  state.history = [{ id: 'own', library: 'mine', wordId: mine.id, at: 12, mode: 'spell', correct: false }]
  const restored = JSON.parse(JSON.stringify(state))
  assert.equal(validate(restored), true)
  const seen = progress(restored.history)
  assert.equal(seen.mine[mine.id].errors, 1)
  assert.equal(Object.keys(seen.system).length, 0)
  assert.equal(sample.zh, original)
  assert.equal(sample.skills, undefined)
  assert.deepEqual(skillsOf(restored.mine[mine.id]), ['listening'])
})
