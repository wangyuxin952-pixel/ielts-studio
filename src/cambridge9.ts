import type { Paper } from './papers.ts'
import { choiceLabels } from './cambridge8.ts'
import { reading9 } from './c9Reading.ts'
import { other9 } from './c9Other.ts'

type Block = (typeof reading9)[string]['blocks'][number]
const numbers = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i)
const testOf = (paper: Paper) => paper.id.split('-')[1]
export const cambridge9: Paper[] = []

// Sections and drills point to the same book pages and original answer numbers.
// They have distinct attempt IDs so practice cannot overwrite a full test.
for (const [test, info] of Object.entries(other9)) {
  const { listening, writing, speaking, readingKey, firstEssay } = info
  const prefix = 'c9-' + test + '-'
  const name = listening ? 'Test ' + test : 'G 类 ' + test.toUpperCase()
  const base = { doc: 'c9', source: '剑桥套题', title: '剑桥 9 · ' + name } as const
  if (listening) {
    cambridge9.push({
      ...base,
      id: prefix + 'l',
      kind: 'listening',
      first: 1,
      last: 40,
      minutes: 30,
      group: '整套模考',
      topic: listening.topic,
      pages: listening.lastOnPage.map((_, i) => listening.firstPage + i),
      answerPages: [info.listeningKey ?? readingKey - 1],
      transcriptPages: listening.transcript,
    })
  }
  writing.forEach(([page, topic], i) => {
    const part = i + 1
    cambridge9.push({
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
      cambridge9.push({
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

  const { passages, blocks, topic } = reading9[test]
  const root = prefix + 'r'
  const textFor = (b: Block) => readingText(test, b)
  const add = (
    suffix: string,
    group: string,
    title: string,
    subtitle: string,
    parts: Block[],
    minutes?: number
  ) => {
    const questionIds = parts.flatMap((b) => numbers(b.from, b.to))
    const pages = new Set(parts.flatMap((b) => [...textFor(b), b.page]))
    cambridge9.push({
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
  add('', '整套练习', base.title, topic, blocks, test === '3' || test === 'b' ? undefined : 60)
  passages.forEach(({ title }, i) => {
    const part = i + 1
    const section = blocks.filter((b) => b.passage === part)
    const label = name + (listening ? ' · Passage ' : ' · Section ') + part
    const partial = (test === '3' && part === 3) || (test === 'b' && part === 2)
    add('-p' + part, '分篇练习', title, label, section, partial ? undefined : 20)
    for (const block of section) {
      const { from, to: last, type } = block
      const range = from === last ? 'Q' + from : 'Q' + from + '–' + last
      add(
        '-q' + from,
        '题型专项',
        name + ' · ' + type + ' · ' + range,
        (listening ? 'Passage ' : 'Section ') + part + ' · ' + title,
        [block],
        Math.ceil((last - from + 1) * 1.5)
      )
    }
  })
}

// The first two General Training sections may pair separate notices with separate tasks.
function readingText(test: string, block: Block) {
  if (test === 'a' && block.passage === 1) return block.from === 1 ? [93, 94] : [96]
  if (test === 'a' && block.passage === 2) return block.from === 15 ? [98] : [100]
  if (test === 'b' && block.passage === 1) return block.from === 1 ? [107] : [109]
  return reading9[test].passages[block.passage - 1].text
}

export const c9Block = (paper: Paper, n: number): Block | undefined =>
  paper.doc === 'c9' && paper.kind === 'reading'
    ? reading9[testOf(paper)].blocks.find((b) => n >= b.from && n <= b.to)
    : undefined

export function c9Pages(paper: Paper, n: number): { text: number[]; questions?: number[]; passage?: number } {
  const test = testOf(paper)
  const block = c9Block(paper, n)
  if (block) {
    const { passage, page } = block
    return { text: readingText(test, block), questions: [page], passage }
  }
  const audio = other9[test].listening
  if (paper.kind === 'listening' && audio) {
    const { firstPage, lastOnPage } = audio
    const part = Math.ceil(n / 10)
    const current = firstPage + lastOnPage.findIndex((last) => last >= n)
    const pages = lastOnPage.flatMap((end, i) =>
      end > (part - 1) * 10 && (lastOnPage[i - 1] ?? 0) < part * 10 ? [firstPage + i] : []
    )
    return { text: [current, ...pages.filter((page) => page !== current)], passage: part }
  }
  return { text: [] }
}

export function c9Options(paper: Paper, n: number) {
  const code =
    paper.kind === 'reading'
      ? c9Block(paper, n)?.options
      : other9[testOf(paper)].listening?.choices.find(([a, b]) => n >= a && n <= b)?.[2]
  return choiceLabels(code)
}

export function c9Hint(paper: Paper, n: number) {
  if (paper.id === 'c9-1-l' && n === 33) return '填写两项，用空格分隔，顺序不限'
  if (paper.id === 'c9-2-l' && n === 12) return '按原文顺序填写两项，用空格分隔'
  if ((paper.keyId === 'c9-1-r' && n === 28) || (paper.keyId === 'c9-b-r' && n === 13))
    return '填写两项，用空格分隔，顺序不限'
  return c9Block(paper, n)?.hint || '按题目要求填写答案'
}

export function c9Warning(paper: Paper, n?: number) {
  if (paper.doc !== 'c9') return ''
  if (paper.kind === 'listening' && (!n || n <= 10)) return '扫描件的第一节有手写痕迹，复盘时请以答案册为准。'
  if (paper.keyId === 'c9-1-r' && (n || paper.first!) <= 17)
    return '扫描件第 10–12 页有手写痕迹，复盘时请以答案册为准。'
  if (paper.keyId === 'c9-3-r' && paper.last === 32 && (!n || n >= 27))
    return '题册缺少第 33–40 题。只统计本次可见的 ' + paper.questionIds!.length + ' 题。'
  if (paper.keyId === 'c9-b-r' && paper.first! <= 20 && paper.last! >= 20 && (!n || n === 20 || n === 28))
    return '题册缺少第 21–27 题，这 7 题不计入成绩。'
  return ''
}
