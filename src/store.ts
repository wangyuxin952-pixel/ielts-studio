import { useEffect, useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import { empty, merge, validate, type State } from './model'
const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
export const cloud =
  url &&
  /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url) &&
  key?.startsWith('sb_publishable_') &&
  location.protocol !== 'file:'
    ? createClient(url, key, { auth: { flowType: 'pkce', storageKey: 'studio-auth' } })
    : null
const db = new Promise<IDBDatabase>((resolve, reject) => {
  const req = indexedDB.open('ielts-studio-v1', 1)
  req.onupgradeneeded = () => req.result.createObjectStore('people')
  req.onerror = () => reject(req.error)
  req.onsuccess = () => resolve(req.result)
})
const stateKey = (user: string) => location.pathname.replace(/index\.html$/, '') + ':' + user
export async function loadState(user: string) {
  const database = await db
  let journal: State | undefined
  try {
    const body = JSON.parse(localStorage.getItem('studio-pending:' + stateKey(user)) || 'null')
    if (validate(body)) journal = body
  } catch {}
  return new Promise<State>((resolve, reject) => {
    const r = database.transaction('people').objectStore('people').get(stateKey(user))
    r.onsuccess = () =>
      r.result && !validate(r.result)
        ? reject(Error('数据格式异常'))
        : resolve(journal ? merge(r.result || empty(), journal) : r.result || empty())
    r.onerror = () => reject(r.error)
  })
}
async function persist(user: string, state: State) {
  // Retain a synchronous checkpoint until the IndexedDB transaction commits.
  // A reload immediately after Save must not discard a pending transaction.
  const key = 'studio-pending:' + stateKey(user)
  let checkpoint = ''
  try {
    checkpoint = JSON.stringify(state)
    localStorage.setItem(key, checkpoint)
  } catch {}
  const database = await db
  await new Promise<void>((resolve, reject) => {
    const tx = database.transaction('people', 'readwrite')
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(tx.error)
    tx.objectStore('people').put(state, stateKey(user))
  })
  try {
    if (checkpoint && localStorage.getItem(key) === checkpoint) localStorage.removeItem(key)
  } catch {}
}
export function useAccount() {
  const [user, setUser] = useState<string | null>(cloud ? null : 'local')
  useEffect(() => {
    if (!cloud) return
    const { data } = cloud.auth.onAuthStateChange((_, s) => setUser(s?.user.id || 'local'))
    return () => data.subscription.unsubscribe()
  }, [])
  return user
}
function canonical(o: any): any {
  if (Array.isArray(o)) return o.map(canonical)
  if (o && typeof o === 'object')
    return Object.fromEntries(
      Object.keys(o)
        .sort()
        .map((k) => [k, canonical(o[k])])
    )
  return o
}
const same = (a: State, b: State) => JSON.stringify(canonical(a)) === JSON.stringify(canonical(b))
export class Store {
  value = empty()
  status = '加载中'
  ready = false
  live = true
  pending = false
  busy = false
  delayed = 0
  lastEdit = 0
  user: string
  listener: () => void
  channel?: BroadcastChannel
  constructor(user: string, listener: () => void) {
    this.user = user
    this.listener = listener
  }
  setStatus = (value: string) => {
    if (this.live && this.status !== value) {
      this.status = value
      this.listener()
    }
  }
  start = async () => {
    try {
      this.value = await loadState(this.user)
    } catch {
      this.setStatus('存储不可用，请允许浏览器保存网站数据并刷新')
      return
    }
    if (!this.live) return
    if (typeof BroadcastChannel !== 'undefined') {
      this.channel = new BroadcastChannel('studio' + stateKey(this.user))
      this.channel.onmessage = ({ data }) => {
        if (validate(data)) {
          const next = merge(this.value, data)
          if (!same(this.value, next)) this.write(next, false)
        }
      }
    }
    this.ready = true
    this.setStatus(this.user === 'local' ? '本机保存' : '同步中')
    this.sync()
  }
  close = () => {
    this.live = false
    this.channel?.close()
    clearTimeout(this.delayed)
  }
  update = (fn: (s: State) => State) => {
    if (this.ready && this.live) {
      this.lastEdit = Date.now()
      this.write(fn(this.value), true)
    }
  }
  write = (next: State, publish: boolean) => {
    this.value = next
    this.listener()
    persist(this.user, next).catch(() => this.setStatus('本机保存失败，请立即导出'))
    if (publish) this.channel?.postMessage(next)
    if (this.user !== 'local') {
      this.pending = true
      this.setStatus('等待同步')
      clearTimeout(this.delayed)
      this.delayed = window.setTimeout(this.sync, 900)
    }
  }
  sync = async () => {
    if (!cloud || this.user === 'local' || !this.ready || this.busy || !this.live) return
    if (!navigator.onLine) {
      this.setStatus('离线 · 待同步')
      return
    }
    this.busy = true
    try {
      for (let retry = 0; retry < 4 && this.live; retry++) {
        const { data: row, error } = await cloud
          .from('ielts_state')
          .select('body,version')
          .eq('owner', this.user)
          .maybeSingle()
        if (!this.live) return
        if (error || (row && !validate(row.body))) throw error || Error('云端格式错误')
        const next = row ? merge(row.body, this.value) : this.value
        if (!same(next, this.value)) {
          this.value = next
          this.listener()
          await persist(this.user, next)
        }
        if (!this.live) return
        if (row && same(row.body, next) && same(this.value, next)) {
          this.pending = false
          this.setStatus('已同步')
          return
        }
        const table = cloud.from('ielts_state')
        const result = row
          ? await table
              .update({ body: next, version: row.version + 1 })
              .eq('owner', this.user)
              .eq('version', row.version)
              .select('version')
          : await table.insert({ owner: this.user, body: next }).select('version')
        if (result.error && result.error.code !== '23505') throw result.error
        if (result.data?.length && same(this.value, next)) {
          this.pending = false
          this.setStatus('已同步')
          return
        }
      }
      this.setStatus('等待同步')
    } catch {
      this.setStatus('同步失败 · 将重试')
    } finally {
      this.busy = false
    }
  }
}
