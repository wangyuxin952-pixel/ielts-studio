import { test } from 'node:test'
import assert from 'node:assert/strict'
import { empty, merge, validate } from '../src/model.ts'
import {
  docs,
  papers,
  materials,
  isBook,
  attemptKey,
  updateAttempt,
  expireAttempts,
  attemptsOf,
} from '../src/papers.ts'

test('free publications and self-supplied books have distinct, valid routes and page ranges', () => {
  assert.equal(new Set(papers.map((p) => p.id)).size, papers.length)
  for (const paper of papers) {
    const doc = docs[paper.doc]
    assert.ok(doc && materials(paper).every((id) => docs[id]))
    if (isBook(paper.doc)) {
      assert.equal(paper.source, '剑桥套题')
      assert.ok(paper.pages.every((page) => page > 0 && page <= doc.pages))
      assert.ok(
        [...(paper.transcriptPages || []), ...(paper.answerPages || [])].every(
          (page) => page > 0 && page <= docs[paper.doc + 'key'].pages
        )
      )
    } else if (paper.source === '剑桥套题') {
      assert.match(doc.url, /^https:\/\/shop.cambridge.org\//)
      assert.equal(paper.pages, undefined)
    } else {
      assert.match(doc.url, /^https:\/\/ielts.org\/cdn\//)
      assert.ok(paper.pages.length > 0)
      for (const n of [...paper.pages, ...(paper.answerPages || [])]) assert.ok(n > 0 && n <= doc.pages)
    }
    if (paper.kind === 'reading') assert.ok(paper.last >= paper.first)
    if (paper.kind === 'writing') assert.equal(paper.minutes, paper.part === 1 ? 20 : 40)
  }
  assert.deepEqual(
    papers.filter((p) => p.doc === 'sret').map((p) => p.promptNumber),
    [1, 2, 3, 4, 5, 6, 7, 8, 9]
  )
  assert.deepEqual(
    papers.filter((p) => p.doc === 'w16').flatMap((p) => p.pages),
    [65, 66]
  )
  assert.equal(papers.filter((p) => p.kind === 'writing' && p.source === '退役真题').length, 4)
  assert.equal(papers.filter((p) => p.doc === 'rskills').length, 13)
  const pieces = papers.filter((p) => p.group === '分篇练习' && p.doc === 'rtext')
  assert.deepEqual(
    pieces.map((p) => [p.first, p.last]),
    [
      [1, 13],
      [14, 26],
      [27, 40],
    ]
  )
  for (const paper of papers.filter(
    (p) => p.answerPages && p.kind !== 'speaking' && p.source !== '剑桥套题'
  )) {
    assert.ok(!paper.pages.some((page) => paper.answerPages.includes(page)))
  }
})

const key = attemptKey('a'),
  other = attemptKey('b')
const start = {
  id: 'a',
  paperId: 'r-full',
  started: 1000,
  mode: 'timed',
  deadline: 61000,
  values: { answers: { 1: 'a' } },
}
test('draft edits, submission and regrading preserve earlier writing, notes, attempts and daily logs', () => {
  const draft = {
    [key]: start,
    logs: [{ at: 100, title: 'original' }],
    notes: [{ at: 20 }],
    versions: [{ at: 55 }],
    essay1: 'before',
  }
  const edit = { ...draft, ...updateAttempt(draft, 'a', { cursor: 7 }, undefined, false, 2300) }
  assert.equal(edit[key].values.answers[1], 'a')
  assert.equal(edit.logs.length, 1)
  const submitted = { ...edit, ...updateAttempt(edit, 'a', {}, undefined, true, 3000) }
  assert.equal(submitted.logs.length, 2)
  assert.equal(submitted.logs[0].elapsed, 2)
  const review = {
    ...submitted,
    ...updateAttempt(submitted, 'a', { reasons: { 2: 'time' } }, { score: 39, total: 40, wrong: [2] }),
  }
  assert.equal(review.logs[0].score, 39)
  assert.equal(review.logs.length, 2)
  assert.deepEqual(updateAttempt(review, 'a', {}, undefined, true), {})
  assert.equal(review.essay1, 'before')
  assert.deepEqual(review.versions, draft.versions)
  assert.deepEqual(review.notes, draft.notes)
  assert.ok(validate({ ...empty(), practice: review }))
})

test('wall-clock expiry runs outside the tab and ignores late answers', () => {
  const draft = { [key]: start, [other]: { ...start, id: 'b', paperId: 'w16-66' } }
  assert.deepEqual(expireAttempts(draft, 60000), {})
  const changes = expireAttempts(draft, 63000)
  assert.equal(changes.logs.length, 2)
  assert.ok(attemptsOf(changes).every((a) => a.done === 61000))
  assert.deepEqual(expireAttempts(changes, 65000), {})
  assert.deepEqual(updateAttempt(draft, 'a', { cursor: 9 }, {}, false, 61001)[key].values, start.values)
})

test('a later offline draft cannot reopen a submission or duplicate the same log', () => {
  const draft = { ...empty(), practice: { [key]: start }, clocks: { ['p:' + key]: 70000 } }
  const complete = {
    ...empty(),
    practice: expireAttempts(draft.practice, 62000),
    clocks: { ['p:' + key]: 61000, 'p:logs': 61000 },
  }
  for (const merged of [merge(draft, complete), merge(complete, draft)]) {
    assert.equal(merged.practice[key].done, 61000)
    assert.equal(merged.practice.logs.length, 1)
    assert.equal(merged.clocks['p:' + key], 70000)
  }
  const regraded = {
    ...complete,
    practice: { ...complete.practice, logs: [{ at: 61999, paperAttemptId: 'a', score: 1 }] },
    clocks: { ...complete.clocks, 'p:logs': 71000 },
  }
  const history = merge(complete, regraded).practice.logs
  assert.equal(history.length, 1)
  assert.equal(history[0].score, 1)
})

test('Cambridge 8 keeps all 40 original questions, transcripts and writing responses for old attempts', async () => {
  const { c8Pages, c8Options, c8Warning } = await import('../src/cambridge8.ts')
  const book = papers.filter((p) => p.doc === 'c8' && (!p.keyId || p.keyId === p.id))
  assert.equal(book.length, 34)
  assert.equal(new Set(book.flatMap((p) => p.pages)).size, 120)
  assert.equal(
    new Set(book.flatMap((p) => [...(p.answerPages || []), ...(p.transcriptPages || [])])).size,
    44
  )
  for (const original of book.filter((p) => p.first)) {
    const p = { ...original, questionIds: Array.from({ length: 40 }, (_, i) => i + 1) }
    assert.equal(p.last, 40)
    assert.equal(materials(p)[1], 'c8key')
    for (let i = 1; i <= 40; i++) {
      const { text, questions, passage } = c8Pages(p, i)
      assert.ok(text.length && [...text, ...(questions || [])].every((page) => p.pages.includes(page)))
      if (p.kind === 'listening') assert.equal(passage, Math.ceil(i / 10))
    }
    if (p.id === 'c8-b-r') assert.equal(c8Options(p, 40), undefined)
    if (p.id === 'c8-4-l') {
      assert.ok(c8Warning(p, 27))
      assert.equal(c8Warning(p, 26), '')
    }
  }
})
test('official listening consists of one 40-question paper and eight recordings with separate review pages', () => {
  const official = papers.filter((p) => p.kind === 'listening' && p.source === '官方样题')
  assert.equal(new Set(official.map((p) => p.audioUrl)).size, 9)
  for (const p of official) {
    assert.match(p.audioUrl, /^https:\/\/ielts\.org\/cdn\/.+\.mp3$/)
    if (p.doc === 'lfull') {
      assert.deepEqual(materials(p), ['lfull', 'lkey'])
      assert.equal(p.last, 40)
      assert.equal(p.minutes, undefined)
    } else {
      assert.ok(p.transcriptPages?.length)
      assert.ok(p.transcriptPages.every((n) => !p.pages.includes(n) && !p.answerPages.includes(n)))
    }
  }
})
