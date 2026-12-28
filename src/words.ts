import type { Word } from './types'
import all from './words.json'
import notes from './vocabulary.json'
import { withContext } from './wordTags'
import { norm } from './model'
export const system = withContext(all, notes)
const index = new Map(system.map((w) => [norm(w.word), w]))
type Lex = { zh: string; phonetic?: string }
const cache = new Map<string, Promise<Record<string, Lex>>>()
declare global {
  interface Window {
    __DICT__?: Record<string, string>
  }
}
async function chunk(name: string) {
  const blob = window.__DICT__?.[name]
  if (blob) {
    const bytes = Uint8Array.from(atob(blob), (v) => v.charCodeAt(0))
    return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json()
  }
  if (window.__DICT__) return {}
  const r = await fetch('./dict/' + name + '.json')
  if (r.status === 404) return {}
  if (!r.ok) throw new Error('未加载词典')
  return r.json()
}
export async function lookup(text: string): Promise<Partial<Word>> {
  const k = norm(text)
  if (index.has(k)) {
    const { word, zh, example, phonetic, translation, topic, collocation, synonym, derivatives, usage } =
      index.get(k)!
    return { word, zh, example, phonetic, translation, topic, collocation, synonym, derivatives, usage }
  }
  const name = k
    .replace(/[^a-z]/g, '')
    .slice(0, 2)
    .padEnd(2, '_')
  if (name === '__') return {}
  if (!cache.has(name))
    cache.set(
      name,
      chunk(name).catch((e) => {
        cache.delete(name)
        throw e
      })
    )
  const d = await cache.get(name)!
  if (Object.hasOwn(d, k)) return d[k]
  for (const key of [
    k.replace(/ies$/, 'y'),
    k.replace(/s$/, ''),
    k.replace(/(ed|ing)$/, ''),
    k.replace(/(ed|ing)$/, 'e'),
  ]) {
    if (key !== k && Object.hasOwn(d, key))
      return { zh: d[key].zh, note: '参考原形 ' + key + ' 的释义，请核对。' }
  }
  return {}
}
export function speak(word: string, notify: (s: string) => void) {
  if (!window.speechSynthesis) {
    notify('当前浏览器不支持朗读，请使用 Chrome 或 Safari')
    return
  }
  speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(word)
  u.lang = localStorage.getItem('studio-accent') || 'en-GB'
  u.rate = 0.9
  u.onerror = (e) => {
    if (!['interrupted', 'canceled'].includes(e.error)) notify('朗读失败，请检查设备的英语语音包')
  }
  speechSynthesis.speak(u)
}
export function download(name: string, data: string, mime = 'application/json') {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([data], { type: mime }))
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 60000)
}
