import type { ReadingBlock, ReadingTest } from './indexedBook.ts'

const passage = (title: string, ...text: number[]) => ({ title, text })
const block = (
  from: number,
  to: number,
  passage: number,
  page: number,
  type: string,
  options?: string,
  hint?: string,
  text?: number[]
): ReadingBlock => ({ from, to, passage, page, type, options, hint, text })

const one = '从原文选 1 个词'
const two = '从原文选词，最多 2 个词'
const three = '从原文选词，最多 3 个词'
const reusable = '同一字母可多次使用'
const list = '从词表中选择对应字母'

// One-based PDF pages, not printed page numbers. In General Training sections
// with two independent texts each block opens only its own supporting text.
export const reading8: Record<string, ReadingTest> = {
  '1': {
    topic: '计时、空管与心理学',
    passages: [
      passage('计时工具的演变', 9, 10),
      passage('美国空中交通管制', 14, 15),
      passage('心灵感应实验', 17, 18),
    ],
    blocks: [
      block(1, 4, 1, 11, '信息匹配', 'ABCDEFGH'),
      block(5, 8, 1, 11, '特征匹配', 'ABCDEF'),
      block(9, 13, 1, 12, '图示标注', undefined, two),
      block(14, 19, 2, 13, '段落标题匹配', 'roman10'),
      block(20, 26, 2, 16, '判断题', 'tf'),
      block(27, 30, 3, 19, '句尾匹配', 'ABCDEFG'),
      block(31, 40, 3, 20, '表格填空', undefined, three),
    ],
  },
  '2': {
    topic: '玻璃制造、气候与嗅觉',
    passages: [
      passage('平板玻璃的制造工艺', 32, 33),
      passage('小冰期的气候变化', 37, 38),
      passage('嗅觉的意义与作用', 41, 42),
    ],
    blocks: [
      block(1, 5, 1, 34, '表格填空', undefined, two),
      block(6, 8, 1, 34, '图示标注', undefined, two),
      block(9, 13, 1, 35, '判断题', 'tf'),
      block(14, 17, 2, 36, '段落标题匹配', 'roman9'),
      block(18, 22, 2, 39, '摘要填空', 'ABCDEFGHI', list + '，第 18、19 题顺序不限'),
      block(23, 26, 2, 39, '特征匹配', 'ABC', reusable),
      block(27, 32, 3, 40, '段落标题匹配', 'roman8'),
      block(33, 34, 3, 42, '单项选择', 'ABCD'),
      block(35, 36, 3, 43, '单项选择', 'ABCD'),
      block(37, 40, 3, 43, '句子填空', undefined, one),
    ],
  },
  '3': {
    topic: '激光、天赋与生物钟',
    passages: [passage('用激光防雷', 56, 57), passage('天才的本质', 61, 62), passage('生物钟与衰老', 66, 67)],
    blocks: [
      block(1, 3, 1, 58, '单项选择', 'ABCD'),
      block(4, 6, 1, 58, '句子填空', undefined, two),
      block(7, 10, 1, 59, '摘要填空', 'ABCDEFGHI', list),
      block(11, 13, 1, 60, '观点判断', 'yn'),
      // Page 62 is damaged. Only 14–20 can be answered using page 61.
      block(14, 18, 2, 63, '多项选择', 'ABCDEFGHIJK', '共选 5 项，每题选 1 个字母，顺序不限'),
      block(19, 20, 2, 64, '判断题', 'tf'),
      block(27, 32, 3, 65, '段落标题匹配', 'roman10'),
      block(33, 36, 3, 68, '笔记填空', undefined, two),
      block(37, 40, 3, 68, '观点判断', 'yn'),
    ],
  },
  '4': {
    topic: '数学教育、生物防治与蚂蚁',
    passages: [
      passage('日本的数学教育', 80, 81),
      passage('害虫的生物防治', 84, 85),
      passage('蚂蚁标本的采集', 88, 89),
    ],
    blocks: [
      block(1, 5, 1, 79, '段落标题匹配', 'roman9'),
      block(6, 9, 1, 82, '观点判断', 'yn'),
      block(10, 13, 1, 83, '单项选择', 'ABCD'),
      block(14, 17, 2, 86, '单项选择', 'ABCD'),
      block(18, 21, 2, 87, '观点判断', 'yn'),
      block(22, 26, 2, 87, '句尾匹配', 'ABCDEFGHI'),
      block(27, 30, 3, 90, '判断题', 'tf'),
      block(31, 36, 3, 90, '特征匹配', 'ABCD', reusable),
      block(37, 40, 3, 91, '图示标注', undefined, two),
    ],
  },
  a: {
    topic: '旅游、职场与草药',
    passages: [
      passage('假期选择与旅行保险', 95, 97),
      passage('员工安全与带薪休假', 99, 101),
      passage('紫锥菊的药用历史', 104, 105),
    ],
    blocks: [
      block(1, 3, 1, 96, '特征匹配', 'ABC', undefined, [95]),
      block(4, 6, 1, 96, '简答题', undefined, three, [95]),
      block(7, 14, 1, 98, '特征匹配', 'ABCD', reusable, [97]),
      block(15, 20, 2, 100, '句子填空', undefined, two, [99]),
      block(21, 27, 2, 102, '简答题', undefined, '从原文选词或数字，最多 3 个词和 1 个数字', [101]),
      block(28, 33, 3, 103, '段落标题匹配', 'roman11'),
      block(34, 40, 3, 106, '判断题', 'tf'),
    ],
  },
  b: {
    topic: '消费、环保与双语教育',
    passages: [
      passage('退换鞋与银行卡挂失', 108, 110),
      passage('职场回收与面试技巧', 112, 113, 114),
      passage('双语教育的挑战', 116, 117),
    ],
    blocks: [
      block(1, 8, 1, 109, '判断题', 'tf', undefined, [108]),
      block(9, 14, 1, 111, '单项选择', 'ABCD', undefined, [110]),
      block(15, 21, 2, 113, '简答题', undefined, two, [112, 113]),
      block(22, 27, 2, 115, '句子填空', undefined, two, [114]),
      block(28, 31, 3, 118, '判断题', 'tf'),
      block(32, 38, 3, 118, '特征匹配', 'ABCDE', reusable),
      block(39, 40, 3, 119, '多项选择', undefined, '填写两个字母，用空格分隔，顺序不限'),
    ],
  },
}
