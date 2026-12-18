import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
import * as model from '../src/model.ts'

// Run the actual store in isolation. Only the Vite environment and external
// boundary dependencies are replaced. No Supabase client or real network.
const source = readFileSync(new URL('../src/store.ts', import.meta.url), 'utf8')
const compiled = ts.transpileModule(source.replaceAll('import.meta.env', 'viteEnv'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText

function memoryDB() {
  const records = new Map()
  const result = {
    transaction() {
      const tx = {
        objectStore: () => ({
          get(key) {
            const req = { result: structuredClone(records.get(key)) }
            queueMicrotask(() => req.onsuccess())
            return req
          },
          put(value, key) {
            records.set(key, structuredClone(value))
            queueMicrotask(() => tx.oncomplete())
          },
        }),
      }
      return tx
    },
  }
  return {
    open() {
      const req = { result }
      queueMicrotask(() => req.onsuccess())
      return req
    },
  }
}

function fixture() {
  const state = { row: null, readCount: 0, writes: 0, readError: false, beforeWrite: null }
  const remote = {
    from(name) {
      assert.equal(name, 'ielts_state')
      const where = {}
      let next
      return {
        eq(k, v) {
          where[k] = v
          return this
        },
        async maybeSingle() {
          state.readCount++
          assert.equal(where.owner, 'test-account')
          return state.readError ? { error: Error('unavailable') } : { data: structuredClone(state.row) }
        },
        insert(record) {
          next = record
          return this
        },
        update(record) {
          next = record
          return this
        },
        select() {
          if (!next) return this
          state.writes++
          state.beforeWrite?.()
          if (next.owner) {
            assert.equal(next.owner, 'test-account')
            if (state.row) return { error: { code: '23505' } }
            state.row = { body: structuredClone(next.body), version: 1 }
          } else {
            assert.equal(where.owner, 'test-account')
            if (where.version !== state.row.version) return { data: [] }
            assert.equal(next.version, state.row.version + 1)
            state.row = structuredClone(next)
          }
          return { data: [{ version: state.row.version }] }
        },
      }
    },
  }
  const exports = {}
  const navigator = { onLine: false }
  runInNewContext(compiled, {
    exports,
    navigator,
    location: { protocol: 'https:', pathname: '/study/index.html' },
    indexedDB: memoryDB(),
    window: { setTimeout: () => 1 },
    clearTimeout: () => {},
    viteEnv: {
      VITE_SUPABASE_URL: 'https://test.supabase.co',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_fixture',
    },
    require(name) {
      if (name === './model' || name === './model.ts') return model
      if (name === 'react') return {}
      if (name === '@supabase/supabase-js') return { createClient: () => remote }
      throw Error('Unexpected dependency ' + name)
    },
  })
  const store = new exports.Store('test-account', () => {})
  return { store, state, navigator, loadState: exports.loadState, Store: exports.Store }
}

const answer = (id, at) => ({ id, at, wordId: 'interest', mode: 'spell', library: 'mine', correct: true })
const record = (a) => (s) => ({ ...s, history: [...s.history, a] })

test('offline edits survive local reload, remain account-specific and retry without duplicate uploads', async () => {
  const { store, state, navigator, loadState } = fixture()
  await store.start()
  const a = answer('a', 100)
  store.update(record(a))
  await store.sync()
  assert.equal(store.pending, true)
  assert.equal(state.readCount, 0)
  assert.deepEqual((await loadState('test-account')).history, [a])
  assert.deepEqual((await loadState('local')).history, [])
  navigator.onLine = true
  state.readError = true
  await store.sync()
  assert.equal(store.pending, true)
  assert.equal(store.busy, false)
  assert.equal(state.writes, 0)
  state.readError = false
  await store.sync()
  assert.equal(store.pending, false)
  assert.deepEqual(state.row.body.history, [a])
  await store.sync()
  assert.equal(state.writes, 1)
  store.close()
})

for (const conflict of ['insert', 'update']) {
  test(
    'concurrent ' + conflict + ' is retried against latest version including remote deletions',
    async () => {
      const { store, state, navigator, loadState } = fixture()
      await store.start()
      const a = answer('a', 100),
        b = answer('b', 200)
      const entry = { id: 'interest', word: 'interest', zh: '兴趣', changed: 90 }
      store.update((s) => ({ ...record(a)(s), mine: { interest: entry } }))
      if (conflict === 'update') state.row = { body: model.empty(), version: 2 }
      state.beforeWrite = () => {
        state.beforeWrite = null
        const body = record(b)(model.empty())
        body.mine.interest = { ...entry, changed: 120, removed: true }
        state.row = { body, version: conflict === 'update' ? 3 : 1 }
      }
      navigator.onLine = true
      await store.sync()
      assert.equal(state.writes, 2)
      assert.equal(store.pending, false)
      assert.deepEqual(state.row.body.history, [a, b])
      assert.equal(state.row.body.mine.interest.removed, true)
      assert.deepEqual(await loadState('test-account'), state.row.body)
      store.close()
    }
  )
}

test('an edit while an upload is pending cannot be lost or marked synced too soon', async () => {
  const { store, state, navigator } = fixture()
  await store.start()
  const a = answer('a', 100),
    b = answer('b', 200)
  store.update(record(a))
  state.beforeWrite = () => {
    state.beforeWrite = null
    store.update(record(b))
  }
  navigator.onLine = true
  await store.sync()
  assert.equal(store.pending, false)
  assert.deepEqual(state.row.body.history, [a, b])
  assert.equal(state.writes, 2)
  store.close()
})

test('invalid remote payload never overwrites local data, and a closed store cannot upload', async () => {
  const { store, state, navigator } = fixture()
  await store.start()
  const a = answer('a', 100)
  store.update(record(a))
  state.row = { version: 1, body: { v: 999 } }
  navigator.onLine = true
  await store.sync()
  assert.equal(state.writes, 0)
  assert.deepEqual(store.value.history, [a])
  assert.equal(store.pending, true)
  store.close()
  state.row = null
  await store.sync()
  assert.equal(state.writes, 0)
})

test('guest stays local even when the cloud is configured and online', async () => {
  const { Store, state, navigator, loadState } = fixture()
  navigator.onLine = true
  const guest = new Store('local', () => {})
  await guest.start()
  const a = answer('guest', 100)
  guest.update(record(a))
  await guest.sync()
  assert.equal(state.readCount, 0)
  assert.equal(state.writes, 0)
  assert.deepEqual((await loadState('local')).history, [a])
  guest.close()
})
