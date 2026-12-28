import { test } from 'node:test'
import assert from 'node:assert/strict'
import { languageChecks, applyCheck, recurringChecks, writingFocus } from '../src/outputCoach.ts'
import { localSpeech, transcribeTrack, deviceProofread } from '../src/deviceCoach.ts'

test('suggest exact fragments, keep original intact, refuse stale replacements', () => {
  const original = 'People is busy. A important point is that it can helps.'
  const checks = languageChecks(original)
  assert.deepEqual(
    checks.map((c) => c.fragment),
    ['People is', 'A important', 'can helps']
  )
  assert.equal(applyCheck('We are busy.', checks[0]), 'We are busy.')
  assert.equal(
    checks.reduceRight(applyCheck, original),
    'People are busy. An important point is that it can help.'
  )
  assert.deepEqual(languageChecks('People are busy. Children have a unique opportunity.'), [])
})

test('avoid common false positives after prepositions and auxiliary verbs', () => {
  assert.deepEqual(
    languageChecks('The number of young people is rising. Does she have time? What can he do?'),
    []
  )
})

test('oral fillers only trigger in spoken mode and are not removed automatically', () => {
  const text = 'I mean, um, this is really, really helpful.'
  assert.equal(languageChecks(text).length, 0)
  const checks = languageChecks(text, true)
  assert.deepEqual(
    checks.map((c) => c.fragment),
    ['I mean', 'um', 'really, really']
  )
  assert.equal(applyCheck(text, checks[0]), text)
})

test('recurrent issues count once per original essay and distinguish tasks', () => {
  assert.deepEqual(
    recurringChecks(['She have a book. They is ready.', 'Children has toys.', 'An useful tool.']),
    [['主谓一致', 2]]
  )
  assert.match(writingFocus('Data', 1, false).join(), /概述/)
  assert.match(writingFocus('Data', 1, true).join(), /写信/)
  assert.match(writingFocus('Data', 2, false).join(), /论点/)
})

test('an unsupported recognizer is never used and cannot fall back to cloud speech', async (t) => {
  t.after(() => delete globalThis.SpeechRecognition)
  let starts = 0
  globalThis.SpeechRecognition = class {
    static available() {
      return Promise.resolve('available')
    }
    start() {
      starts++
    }
  }
  assert.equal(await localSpeech(), 'unavailable')
  assert.equal(transcribeTrack({ kind: 'audio', readyState: 'live' }), undefined)
  assert.equal(starts, 0)
})

test('device transcription uses the supplied live audio track and enforces local processing', async (t) => {
  t.after(() => delete globalThis.SpeechRecognition)
  const track = { kind: 'audio', readyState: 'live' }
  globalThis.SpeechRecognition = class {
    processLocally = false
    static available(opts) {
      assert.deepEqual(opts, { langs: ['en-US'], processLocally: true })
      return Promise.resolve('available')
    }
    start(actual) {
      assert.equal(actual, track)
      assert.equal(this.processLocally, true)
      assert.equal(this.lang, 'en-US')
      this.onresult({ results: [[{ transcript: 'Hello' }], [{ transcript: ' world' }]] })
    }
    stop() {
      this.onend()
    }
  }
  assert.equal(await localSpeech(), 'available')
  const end = transcribeTrack(track)
  assert.deepEqual(await end(), { text: 'Hello world', partial: false })
})

test('device proofreading requires an installed model and releases it after use', async (t) => {
  t.after(() => delete globalThis.Proofreader)
  let ready = false,
    calls = 0,
    closed = 0
  globalThis.Proofreader = {
    availability: async () => (ready ? 'available' : 'downloadable'),
    create: async () => {
      calls++
      return { proofread: async (input) => ({ correctedInput: input + '.' }), destroy: () => closed++ }
    },
  }
  assert.equal(await deviceProofread('Here'), undefined)
  assert.equal(calls, 0)
  ready = true
  assert.equal(await deviceProofread('Here'), 'Here.')
  assert.equal(closed, 1)
})
