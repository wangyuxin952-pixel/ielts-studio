import type { Paper } from './papers.ts'
import { makeBook } from './indexedBook.ts'
import { reading10 } from './c10Reading.ts'
import { other10 } from './c10Other.ts'

function specialHint(paper: Paper, n: number) {
  if (paper.keyId === 'c10-2-r' && n === 23) return '填写两项，用空格分隔，顺序不限'
}

function warning(paper: Paper, n?: number) {
  if (paper.id === 'c10-4-l')
    return '原书第 82–83 页缺失，跳过第二节第 11–20 题。本套只计 30 题，听完第一节后请跳过第二节录音。'
  if (!paper.keyId) return ''
  const includes = (from: number, to: number) =>
    paper.first! <= to && paper.last! >= from && (!n || (n >= from - 1 && n <= to + 1))
  if (paper.keyId === 'c10-1-r' && includes(27, 40))
    return '原书第 26–27 页缺失。第三篇仅第 31–33、36–37 题有完整作答依据，其余题目不计分。'
  if (paper.keyId === 'c10-2-r' && includes(14, 26))
    return '原书第 46–47 页缺失。第二篇仅第 23–25 题有完整作答依据，其余题目不计分。'
  if (paper.keyId === 'c10-3-r' && includes(1, 13))
    return '原书第 66–67 页缺失。第一篇仅第 1–2 题有完整作答依据，其余题目不计分。'
  return ''
}

function paired(paper: Paper, n: number) {
  if (paper.kind !== 'listening') return false
  return paper.id === 'c10-1-l' || paper.id === 'c10-3-l' ? n === 11 || n === 12 : n >= 21 && n <= 24
}

export const book10 = makeBook(
  'c10',
  reading10,
  other10,
  { '1': 3, '2': 2, '3': 1 },
  specialHint,
  warning,
  paired
)
