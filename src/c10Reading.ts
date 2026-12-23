// One-based pages of the 112-page question scan. A block is included only when
// the question and its supporting text both survive. Keep the printed numbers.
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
const oneAndNumber = '从原文选词或数字，最多 1 个词和 1 个数字'
const two = '从原文选词，最多 2 个词'
const reusable = '同一字母可多次使用'
const list = '从词表中选择对应字母'

export const reading10: Record<string, ReadingTest> = {
  '1': {
    topic: '阶梯井、欧洲交通与创新心理',
    passages: [
      passage('印度的阶梯井', 8, 9),
      passage('欧洲交通系统的变迁', 13, 14),
      passage('企业创新的心理机制', 16),
    ],
    blocks: [
      block(1, 5, 1, 10, '判断题', 'tf'),
      block(6, 8, 1, 10, '简答题', undefined, one),
      block(9, 13, 1, 11, '表格填空', undefined, oneAndNumber),
      block(14, 21, 2, 12, '段落标题匹配', 'roman11'),
      block(22, 26, 2, 15, '判断题', 'tf'),
      // Printed pp. 26–27 are missing. Only these two ranges have support on p. 25.
      block(31, 33, 3, 17, '句尾匹配', 'ABCDEFG'),
      block(36, 37, 3, 18, '观点判断', 'yn'),
    ],
  },
  '2': {
    topic: '茶与工业革命、儿童教育和美术馆',
    passages: [
      passage('饮茶习惯与工业革命', 31, 32),
      passage('资优儿童的学习方式', 34),
      passage('美术馆与观众的关系', 36, 37),
    ],
    blocks: [
      block(1, 7, 1, 30, '段落标题匹配', 'roman9'),
      block(8, 13, 1, 33, '判断题', 'tf'),
      // Printed pp. 46–47 are missing. Questions 23–25 refer to paragraphs A and B.
      block(23, 25, 2, 35, '句子填空', undefined, '最多 2 个词。第 23 题的两项用空格分隔，顺序不限'),
      block(27, 31, 3, 38, '摘要填空', 'ABCDEFGHIJKL', list),
      block(32, 35, 3, 39, '单项选择', 'ABCD'),
      block(36, 40, 3, 40, '观点判断', 'yn'),
    ],
  },
  '3': {
    topic: '旅游业、秋叶变色与太平洋航海史',
    passages: [
      passage('旅游业的发展与影响', 52),
      passage('秋天的树叶为何变红', 53, 54),
      passage('太平洋岛屿的早期航海者', 57, 58),
    ],
    blocks: [
      // Printed pp. 66–67 are missing. Only paragraphs B and C can be matched.
      block(1, 2, 1, 51, '段落标题匹配', 'roman7'),
      block(14, 18, 2, 55, '信息匹配', 'ABCDEFGHI', reusable),
      block(19, 22, 2, 55, '笔记填空', undefined, one),
      block(23, 25, 2, 56, '判断题', 'tf'),
      block(26, 26, 2, 56, '单项选择', 'ABCD'),
      block(27, 31, 3, 59, '摘要填空', 'ABCDEFGHIJ', list),
      block(32, 35, 3, 60, '单项选择', 'ABCD'),
      block(36, 40, 3, 61, '观点判断', 'yn'),
    ],
  },
  '4': {
    topic: '加州山火、性格改变与返祖现象',
    passages: [
      passage('加利福尼亚的大规模山火', 71, 72),
      passage('性格如何改变', 75, 76),
      passage('进化中的返祖现象', 80, 81),
    ],
    blocks: [
      block(1, 6, 1, 73, '笔记填空', undefined, oneAndNumber),
      block(7, 13, 1, 74, '判断题', 'tf'),
      block(14, 18, 2, 77, '摘要填空', undefined, two),
      block(19, 22, 2, 78, '特征匹配', 'ABCDEFG'),
      block(23, 26, 2, 79, '信息匹配', 'ABCDEFGH'),
      block(27, 31, 3, 82, '单项选择', 'ABCD'),
      block(32, 36, 3, 83, '句尾匹配', 'ABCDEFG'),
      block(37, 40, 3, 83, '观点判断', 'yn'),
    ],
  },
  a: {
    topic: '家庭安全、歌剧院参观、营销与树脂产业',
    passages: [
      passage('家用烟雾报警器与悉尼歌剧院导览', 87, 89),
      passage('直邮营销与传播经理招聘', 91, 93),
      passage('新西兰贝壳杉树脂的历史', 95, 96),
    ],
    blocks: [
      block(1, 7, 1, 88, '判断题', 'tf', undefined, [87]),
      block(8, 14, 1, 90, '信息匹配', 'ABCDEFG', reusable, [89]),
      block(15, 21, 2, 92, '句子填空', undefined, two, [91]),
      block(22, 27, 2, 94, '笔记填空', undefined, two, [93]),
      block(28, 33, 3, 97, '信息匹配', 'ABCDEF', reusable),
      block(34, 39, 3, 98, '特征匹配', 'ABCDEFGHI', '将事件与对应时期匹配'),
      block(40, 40, 3, 98, '单项选择', 'ABCD'),
    ],
  },
  b: {
    topic: '护照与机场服务、求职和科学发现',
    passages: [
      passage('护照申请与奥克兰机场服务', 100, 103),
      passage('间隔年规划与面试技巧', 104, 106),
      passage('科学研究中的偶然发现', 108, 109),
    ],
    blocks: [
      block(1, 7, 1, 101, '判断题', 'tf', undefined, [100]),
      block(8, 14, 1, 102, '段落标题匹配', 'roman10', undefined, [103]),
      block(15, 20, 2, 105, '判断题', 'tf', undefined, [104]),
      block(21, 27, 2, 107, '信息匹配', 'ABCDEFGH', reusable, [106]),
      block(28, 31, 3, 110, '句尾匹配', 'ABCDEFG'),
      block(32, 37, 3, 110, '特征匹配', 'ABC', reusable),
      block(38, 40, 3, 111, '摘要填空', undefined, two),
    ],
  },
}
