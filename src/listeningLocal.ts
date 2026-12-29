// Audio, clips, dictation and shadowing never enter the synced practice data.
// Keep the original three-part key for previously imported audio files.
export type AudioKey = [string, string, string]
export const audioScope = (owner: string, paperId: string): AudioKey => [
  location.pathname.replace(/index\.html$/, ''),
  owner,
  paperId,
]

export type Phrase = {
  id: string
  source: string
  question: number
  track: number
  start: number
  end: number
  text: string
  voice?: Blob
}

export function access<T>(write: boolean, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('ielts-studio-paper-audio', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('tracks')
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const db = request.result
      try {
        const tx = db.transaction('tracks', write ? 'readwrite' : 'readonly')
        const op = run(tx.objectStore('tracks'))
        tx.oncomplete = () => resolve(op.result)
        tx.onabort = () => reject(tx.error)
      } catch (e) {
        reject(e)
      } finally {
        db.close()
      }
    }
  })
}

export const localAudio = async (key: AudioKey): Promise<File[]> =>
  (await access(false, (store) => store.get(key))) || []

export async function replaceAudio(key: AudioKey, files: File[]) {
  // Invalidate all section boundaries atomically, even for an identically named replacement.
  await access(true, (store) => {
    if (files.length) store.put(files, key)
    else store.delete(key)
    return store.put({ revision: Date.now() + '-' + Math.random(), parts: {} }, [...key, 'sections'])
  })
}

// A longer key separates notes from the file list without upgrading the database.
export function localPhrases(scope: AudioKey): Promise<Phrase[]> {
  const prefix = [...scope, 'phrase']
  return access(false, (store) => store.getAll(IDBKeyRange.bound(prefix, [...prefix, []])))
}
export const savePhrase = (scope: AudioKey, item: Phrase) =>
  access(true, (store) => store.put(item, [...scope, 'phrase', item.id]))
export const removePhrase = (scope: AudioKey, id: string) =>
  access(true, (store) => store.delete([...scope, 'phrase', id]))

export const stamp = (value: number, precise = false) =>
  [Math.floor(value / 60), Math.floor(value % 60)].map((n) => String(n).padStart(2, '0')).join(':') +
  (precise ? '.' + (Math.floor(value * 10) % 10) : '')

// Test the browser decoder, not just the file extension. No playback or upload.
export function verifyTrack(file: File, requireDuration = false): Promise<number> {
  return new Promise((resolve, reject) => {
    const player = new Audio()
    const src = URL.createObjectURL(file)
    const timeout = window.setTimeout(() => finish(false), 12000)
    function finish(valid: boolean) {
      const duration = player.duration
      window.clearTimeout(timeout)
      player.oncanplay = player.onerror = null
      player.removeAttribute('src')
      player.load()
      URL.revokeObjectURL(src)
      if (valid && (!requireDuration || (Number.isFinite(duration) && duration > 0))) resolve(duration)
      else reject(new Error('无法播放“' + file.name + '”，请检查文件或改用 MP3、M4A。'))
    }
    player.preload = 'auto'
    player.onerror = () => finish(false)
    player.oncanplay = () => finish(true)
    player.src = src
  })
}
