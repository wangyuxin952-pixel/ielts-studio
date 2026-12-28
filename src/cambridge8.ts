import type { Paper } from './papers.ts'
import { makeBook } from './indexedBook.ts'
import { reading8 } from './c8Reading.ts'
import { other8 } from './c8Other.ts'
export { choiceLabels } from './c8Choices.ts'

function specialHint(paper: Paper, n: number) {
  const id = paper.keyId || paper.id
  if (id === 'c8-a-r' && n === 5) return '填写两项活动，用空格分隔，顺序不限'
  if (id === 'c8-1-r' && (n === 34 || n === 35)) return '每空最多 3 个词，第 34、35 题顺序不限'
  if (id === 'c8-3-r' && (n === 33 || n === 34)) return '每空最多 2 个词，第 33、34 题顺序不限'
  if (id === 'c8-1-l' && ((n >= 16 && n <= 18) || (n >= 25 && n <= 27)))
    return '共选 3 项，每题选 1 个字母，顺序不限'
}

function paired(paper: Paper, n: number) {
  return (
    (paper.id === 'c8-1-l' && (n === 19 || n === 20)) ||
    (paper.id === 'c8-3-l' && (n === 9 || n === 10)) ||
    (paper.id === 'c8-4-l' && n >= 21 && n <= 24)
  )
}

// Original full papers included every number. A resumed attempt supplies its
// own question list, so the scan gaps must not change its pages or denominator.
const includesGap = (paper: Paper, from: number, to: number) =>
  !paper.questionIds || paper.questionIds.some((id) => id >= from && id <= to)

export function c8Warning(paper: Paper, n?: number) {
  const id = paper.keyId || paper.id
  const covers = (from: number, to: number) =>
    (paper.first ?? 1) <= to && (paper.last ?? 40) >= from && (n === undefined || (n >= from && n <= to))
  if (id === 'c8-1-r' && covers(31, 40))
    return '题册第 20 页的表格扫描较模糊，涉及第 31–40 题，建议对照纸质书。'
  if (id === 'c8-3-r' && covers(14, 26))
    return includesGap(paper, 21, 26)
      ? '题册第 62 页扫描不完整。旧答卷保留原题号和分数，请对照纸质书补读第二篇。'
      : '题册第 62 页扫描不完整。第二篇只练第 14–20 题，第 21–26 题不计分，可对照纸质书补读。'
  if (id === 'c8-4-l' && (n === undefined || (n >= 27 && n <= 31)))
    return includesGap(paper, 27, 30)
      ? '题册第 76 页扫描重影。旧答卷保留原题号和分数，第 27–30 题请对照纸质书。'
      : '题册第 76 页扫描重影。第 27–30 题不计分，请从第四节第 31 题继续。'
  return ''
}

const indexed = makeBook('c8', reading8, other8, { '3': 2 }, specialHint, c8Warning, paired)

function legacyReading(paper: Paper, n: number) {
  return paper.id === 'c8-3-r' && n >= 19 && n <= 26 && includesGap(paper, 21, 26)
}

export function c8Block(paper: Paper, n: number) {
  if (legacyReading(paper, n)) return { ...indexed.block(paper, 19)!, to: 26 }
  return indexed.block(paper, n)
}

export function c8Options(paper: Paper, n: number) {
  return indexed.options(paper, legacyReading(paper, n) ? 19 : n)
}

export function c8Pages(paper: Paper, n: number): ReturnType<typeof indexed.pages> {
  if (paper.id === 'c8-4-l' && n >= 21 && n <= 30) {
    if (!includesGap(paper, 27, 30)) return n > 26 ? { text: [] } : { text: [75], passage: 3 }
    if (n >= 27) return { text: [76, 75], passage: 3 }
  }
  const pages = indexed.pages(paper, legacyReading(paper, n) ? 19 : n)
  if ((paper.keyId || paper.id) === 'c8-3-r' && pages.passage === 2 && !includesGap(paper, 21, 26))
    return { ...pages, text: [61] }
  return pages
}

export const book8 = { ...indexed, pages: c8Pages, block: c8Block, options: c8Options }
export const { papers: cambridge8, hint: c8Hint } = book8
