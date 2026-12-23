import type { Paper } from './papers.ts'
import { choiceLabels } from './cambridge8.ts'
import { questionRange as numbers } from './paperGrading.ts'

export type ReadingBlock = {
  from: number
  to: number
  passage: number
  page: number
  text?: number[]
  type: string
  options?: string
  hint?: string
}
export type ReadingTest = {
  topic: string
  passages: { title: string; text: number[] }[]
  blocks: ReadingBlock[]
}
export type OtherTest = {
  listening?: {
    firstPage: number
    lastOnPage: number[]
    missing?: [from: number, to: number]
    transcript: number[]
    topic: string
    choices: [from: number, to: number, options: string][]
  }
  writing: [page: number, topic: string][]
  speaking?: [page: number, part1: string, part2: string, part3: string]
  readingKey: number
  listeningKey?: number
  firstEssay: number
}

const testOf = (paper: Paper) => paper.id.split('-')[1]

export function makeBook(
  doc: string,
  reading: Record<string, ReadingTest>,
  other: Record<string, OtherTest>,
  partialPassage: Record<string, number>,
  extraHint: (paper: Paper, n: number) => string | undefined,
  warning: (paper: Paper, n?: number) => string,
  paired: (paper: Paper, n: number) => boolean
) {
  const papers: Paper[] = []
  const readingText = (test: string, b: ReadingBlock) => b.text ?? reading[test].passages[b.passage - 1].text
  // Sections and drills point to the same book pages and original answer numbers.
  // They have distinct attempt IDs so practice cannot overwrite a full test.
  for (const [test, info] of Object.entries(other)) {
    const { listening, writing, speaking, readingKey, firstEssay } = info
    const prefix = doc + '-' + test + '-'
    const name = listening ? 'Test ' + test : 'G 类 ' + test.toUpperCase()
    const base = { doc, source: '剑桥套题', title: '剑桥 ' + doc.slice(1) + ' · ' + name } as const
    if (listening) {
      const { missing } = listening
      const questionIds = missing ? numbers(1, 40).filter((n) => n < missing[0] || n > missing[1]) : undefined
      papers.push({
        ...base,
        id: prefix + 'l',
        kind: 'listening',
        first: 1,
        last: 40,
        questionIds,
        minutes: missing ? undefined : 30,
        group: '整套模考',
        topic: listening.topic,
        pages: listening.lastOnPage.map((_, i) => listening.firstPage + i),
        answerPages: [info.listeningKey ?? readingKey - 1],
        transcriptPages: listening.transcript,
      })
    }
    writing.forEach(([page, topic], i) => {
      const part = i + 1
      papers.push({
        ...base,
        id: prefix + 'w' + part,
        kind: 'writing',
        part,
        topic,
        group: 'Task ' + part,
        minutes: 20 * part,
        pages: [page],
        answerPages: [firstEssay + i],
      })
    })
    if (speaking) {
      for (const part of [1, 2, 3] as const) {
        papers.push({
          ...base,
          id: prefix + 's' + part,
          kind: 'speaking',
          part,
          group: 'Part ' + part,
          topic: speaking[part],
          pages: [speaking[0]],
        })
      }
    }

    const { passages, blocks, topic } = reading[test]
    const root = prefix + 'r'
    const textFor = (b: ReadingBlock) => readingText(test, b)
    const add = (
      suffix: string,
      group: string,
      title: string,
      subtitle: string,
      parts: ReadingBlock[],
      minutes?: number
    ) => {
      const questionIds = parts.flatMap((b) => numbers(b.from, b.to))
      const pages = new Set(parts.flatMap((b) => [...textFor(b), b.page]))
      papers.push({
        ...base,
        title,
        group,
        topic: subtitle,
        minutes,
        id: root + suffix,
        kind: 'reading',
        questionIds,
        first: questionIds[0],
        last: questionIds.at(-1),
        keyId: root,
        pages: [...pages].sort((a, b) => a - b),
        answerPages: [readingKey],
        skills: [...new Set(parts.map((b) => b.type))],
      })
    }
    add('', '整套练习', base.title, topic, blocks, partialPassage[test] ? undefined : 60)
    passages.forEach(({ title }, i) => {
      const part = i + 1
      const section = blocks.filter((b) => b.passage === part)
      const label = base.title + (listening ? ' · Passage ' : ' · Section ') + part
      const partial = partialPassage[test] === part
      add('-p' + part, '分篇练习', title, label, section, partial ? undefined : 20)
      for (const block of section) {
        const { from, to: last, type } = block
        const range = from === last ? 'Q' + from : 'Q' + from + '–' + last
        add(
          '-q' + from,
          '题型专项',
          base.title + ' · ' + type + ' · ' + range,
          (listening ? 'Passage ' : 'Section ') + part + ' · ' + title,
          [block],
          Math.ceil((last - from + 1) * 1.5)
        )
      }
    })
  }

  const getBlock = (paper: Paper, n: number): ReadingBlock | undefined =>
    paper.doc === doc && paper.kind === 'reading'
      ? reading[testOf(paper)].blocks.find((b) => n >= b.from && n <= b.to)
      : undefined

  function pages(paper: Paper, n: number): { text: number[]; questions?: number[]; passage?: number } {
    const test = testOf(paper)
    const block = getBlock(paper, n)
    if (block) {
      const { passage, page } = block
      return { text: readingText(test, block), questions: [page], passage }
    }
    const audio = other[test]?.listening
    if (paper.kind === 'listening' && audio) {
      const { firstPage, lastOnPage, missing } = audio
      if (missing && n >= missing[0] && n <= missing[1]) return { text: [] }
      const part = Math.ceil(n / 10)
      const current = firstPage + lastOnPage.findIndex((last) => last >= n)
      const sectionPages = lastOnPage.flatMap((end, i) =>
        end > (part - 1) * 10 && (lastOnPage[i - 1] ?? 0) < part * 10 ? [firstPage + i] : []
      )
      return { text: [current, ...sectionPages.filter((page) => page !== current)], passage: part }
    }
    return { text: [] }
  }

  function options(paper: Paper, n: number) {
    const code =
      paper.kind === 'reading'
        ? getBlock(paper, n)?.options
        : other[testOf(paper)].listening?.choices.find(([a, b]) => n >= a && n <= b)?.[2]
    return choiceLabels(code)
  }

  function hint(paper: Paper, n: number) {
    return extraHint(paper, n) || getBlock(paper, n)?.hint || '按题目要求填写答案'
  }
  return { papers, block: getBlock, pages, options, hint, warning, paired }
}
