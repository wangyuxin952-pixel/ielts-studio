import { useEffect, useState } from 'react'
import { paperFile } from './pdfFiles'
import { docs, localBooks } from './papers'
import { camListening, noFiles, readingPool, sectionIds, type Ready } from './dailyPlan'
import { idsFor } from './review'
import { readyParts } from './partAudio'
import { selectAnswers, type AnswerKey } from './paperGrading'

function canGrade(key: AnswerKey | undefined, ids: number[]) {
  if (!key || !ids.length || !ids.every((n) => key[n]?.accepted?.length && key[n].ids?.includes(n)))
    return false
  return !!selectAnswers(key, ids)
}

async function loadFiles(owner: string): Promise<Ready> {
  const result: Ready = { read: new Set(), parts: new Set() }
  const books = localBooks.map(async (doc) => {
    const [book, key] = await Promise.all([paperFile(owner, doc), paperFile(owner, doc + 'key')])
    if (!book?.verified || !key?.verified || !key.keys) return
    const keys = key.keys
    const passages = readingPool.filter((p) => p.doc === doc)
    const available = passages.filter(
      (p) =>
        p.pages?.every((n) => n <= book.count) &&
        p.answerPages?.every((n) => n <= key.count) &&
        canGrade(keys[p.keyId || p.id], idsFor(p))
    )
    if (available.length === passages.length) result.read.add(doc)
    else for (const p of available) result.read.add(p.id)

    await Promise.all(
      camListening
        .filter((p) => p.doc === doc)
        .map(async (p) => {
          if (
            !keys[p.id] ||
            !p.pages?.every((n) => n <= book.count) ||
            !p.answerPages?.every((n) => n <= key.count)
          )
            return
          for (const part of await readyParts(owner, p)) {
            if (canGrade(keys[p.id], sectionIds(p, part))) result.parts.add(p.id + ':' + part)
          }
        })
    )
  })
  const official = Promise.all(
    ['rtext', 'rquestions', 'rkey'].map(async (doc) => {
      const file = await paperFile(owner, doc)
      return file?.verified && file.count === docs[doc].pages
    })
  ).then((ready) => {
    if (ready.every(Boolean)) result.read.add('rtext')
  })
  // A failed lookup for one title must not hide other local titles.
  await Promise.allSettled([...books, official])
  return result
}

export function useDailyReady(owner: string, enabled = true) {
  const [state, set] = useState<{ owner: string; files: Ready }>()
  useEffect(() => {
    if (!enabled || !owner) {
      set(undefined)
      return
    }
    let version = 0
    async function load(event?: Event) {
      const changed = (event as CustomEvent | undefined)?.detail?.owner
      if (changed && changed !== owner) return
      const id = ++version
      const files = await loadFiles(owner)
      if (id === version) set({ owner, files })
    }
    void load()
    window.addEventListener('paperfiles', load)
    return () => {
      version++
      window.removeEventListener('paperfiles', load)
    }
  }, [owner, enabled])
  return enabled && state?.owner === owner ? state.files : noFiles
}
