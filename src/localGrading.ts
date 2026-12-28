import { useEffect, useState } from 'react'
import { paperFile, readPages } from './pdfFiles'
import { attemptsOf, isBook, type Paper, type PracticeData, updateAttempt, attemptKey } from './papers'
import { selectAnswers, markAnswers, parseAnswerKey, gradeStats, type AnswerKey } from './paperGrading'
import { findPaper, idsFor, attemptPaper, objective, statusOf } from './review'

export const answerDoc = (paper: Paper) =>
  isBook(paper.doc)
    ? paper.doc + 'key'
    : ({ lfull: 'lkey', lsample: 'lsample', rtext: 'rkey', rskills: 'rskills' } as Record<string, string>)[
        paper.doc
      ]

export async function readKey(owner: string, paper: Paper) {
  const doc = answerDoc(paper)
  if (!doc) return
  const original = findPaper(paper.id) || paper
  let table: AnswerKey | undefined | null
  if (isBook(paper.doc)) {
    table = (await paperFile(owner, doc))?.keys?.[paper.keyId || paper.id]
  } else {
    const pages = await readPages(owner, doc, original.answerPages)
    table = parseAnswerKey(
      pages.join('\n'),
      original.first!,
      original.last!,
      paper.kind === 'listening' ? 'listening' : doc === 'rkey' ? 'large' : 'skill'
    )
  }
  return table ? selectAnswers(table, idsFor(paper)) : undefined
}
export const sharedGroups = (key: AnswerKey) =>
  Object.entries(key)
    .filter(([n, x]) => x.ids.length > 1 && x.ids[0] === +n)
    .map(([, x]) => x.ids)

// Catch up after a timer elapsed in a different tab, or an answer pack arrived later.
export function useLocalGrades(
  owner: string,
  data: PracticeData,
  change: (fn: (data: PracticeData) => PracticeData) => void,
  ready: boolean
) {
  const [version, refresh] = useState(0)
  useEffect(() => {
    function reload() {
      refresh((n) => n + 1)
    }
    window.addEventListener('paperfiles', reload)
    return () => window.removeEventListener('paperfiles', reload)
  }, [])
  const waiting = attemptsOf(data).filter((a) => {
    const p = findPaper(a.paperId)
    return (
      a.done &&
      p &&
      objective(p) &&
      answerDoc(p) &&
      !a.values.pasted &&
      !a.values.marks &&
      statusOf(a) !== '已判分'
    )
  })
  const ids = waiting.map((a) => a.id).join()
  useEffect(() => {
    if (!ready || !ids) return
    let stop = false
    async function check() {
      const results = new Map<string, AnswerKey>()
      for (const a of waiting) {
        if (stop) return
        const p = attemptPaper(findPaper(a.paperId)!, a)
        const key = await readKey(owner, p).catch(() => undefined)
        if (key) results.set(a.id, key)
      }
      if (stop || !results.size) return
      change((current) => {
        const patch: PracticeData = {}
        for (const [id, key] of results) {
          const a = current[attemptKey(id)]
          if (!a?.done || a.values.marks || a.values.pasted || statusOf(a) === '已判分') continue
          const marks = markAnswers(key, a.values.answers || {})
          const { total, correct, wrong } = gradeStats(idsFor(attemptPaper(findPaper(a.paperId)!, a)), {
            ...marks,
            ...a.values.overrides,
          })
          Object.assign(
            patch,
            updateAttempt(
              { ...current, ...patch },
              id,
              { marks, groups: sharedGroups(key), pasted: false },
              { total, score: correct, wrong }
            )
          )
        }
        return patch
      })
    }
    void check()
    return () => {
      stop = true
    }
  }, [ids, version, owner, ready])
}
