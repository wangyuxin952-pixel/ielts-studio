import type { Paper } from './papers.ts'
import { makeBook } from './indexedBook.ts'
import { reading9 } from './c9Reading.ts'
import { other9 } from './c9Other.ts'

function specialHint(paper: Paper, n: number) {
  if (paper.id === 'c9-1-l' && n === 33) return '填写两项，用空格分隔，顺序不限'
  if (paper.id === 'c9-2-l' && n === 12) return '按原文顺序填写两项，用空格分隔'
  if ((paper.keyId === 'c9-1-r' && n === 28) || (paper.keyId === 'c9-b-r' && n === 13))
    return '填写两项，用空格分隔，顺序不限'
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

export const book9 = makeBook(
  'c9',
  reading9,
  other9,
  { '3': 3, b: 2 },
  specialHint,
  c9Warning,
  (paper, n) =>
    (paper.id === 'c9-1-l' && (n === 19 || n === 20)) || (paper.id === 'c9-4-l' && (n === 5 || n === 6))
)
export const { papers: cambridge9, block: c9Block, options: c9Options, pages: c9Pages, hint: c9Hint } = book9
