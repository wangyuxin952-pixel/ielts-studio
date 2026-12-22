// Pages are one-based positions in the 117-page question PDF. Keep the printed
// question numbers even where the scan skips pages. No answers are stored here.
type ReadingBlock = {
  from: number
  to: number
  passage: number
  page: number
  type: string
  options?: string
  hint?: string
}

type ReadingTest = {
  topic: string
  passages: { title: string; text: number[] }[]
  blocks: ReadingBlock[]
}

const passage = (title: string, ...text: number[]) => ({ title, text })
const block = (
  from: number,
  to: number,
  passage: number,
  page: number,
  type: string,
  options?: string,
  hint?: string
): ReadingBlock => ({ from, to, passage, page, type, options, hint })

const one = '从原文选 1 个词'
const two = '从原文选词，最多 2 个词'
const three = '从原文选词，最多 3 个词'
const twoAndNumber = '从原文选词或数字，最多 2 个词和 1 个数字'
const reusable = '同一字母可多次使用'

export const reading9: Record<string, ReadingTest> = {
  '1': {
    topic: '合成染料、地外文明与陆龟演化',
    passages: [
      passage('珀金与合成染料的发明', 8, 9),
      passage('寻找地外智慧生命', 13, 14),
      passage('陆龟的演化史', 16, 17),
    ],
    blocks: [
      block(1, 7, 1, 10, '判断题', 'tf'),
      block(8, 13, 1, 11, '简答题', undefined, two),
      block(14, 17, 2, 12, '段落标题匹配', 'roman7'),
      block(18, 20, 2, 15, '简答题', undefined, '从原文选词或数字，最多 3 个词和 1 个数字'),
      block(21, 26, 2, 15, '观点判断', 'yn'),
      block(27, 30, 3, 18, '简答题', undefined, '最多 2 个词。第 28 题的两项用空格分隔，顺序不限'),
      block(31, 33, 3, 18, '判断题', 'tf'),
      block(34, 39, 3, 19, '流程图填空', undefined, twoAndNumber),
      block(40, 40, 3, 20, '单项选择', 'ABCD'),
    ],
  },
  '2': {
    topic: '课堂噪声、金星凌日与创新思维',
    passages: [
      passage('课堂噪声与儿童听力', 32, 33),
      passage('金星凌日与天文测量', 36, 37),
      passage('创新思维的神经科学', 40, 41),
    ],
    blocks: [
      block(1, 6, 1, 34, '信息匹配', 'ABCDEFGHI'),
      block(7, 10, 1, 34, '简答题', undefined, twoAndNumber),
      block(11, 12, 1, 35, '多项选择', 'ABCDEF', '共选 2 项，每题选 1 个字母，顺序不限'),
      block(13, 13, 1, 35, '单项选择', 'ABCD'),
      block(14, 17, 2, 38, '信息匹配', 'ABCDEFG'),
      block(18, 21, 2, 38, '特征匹配', 'ABCD'),
      block(22, 26, 2, 39, '判断题', 'tf'),
      block(27, 31, 3, 42, '单项选择', 'ABCD'),
      block(32, 37, 3, 43, '观点判断', 'yn'),
      block(38, 40, 3, 43, '句尾匹配', 'ABCDE'),
    ],
  },
  '3': {
    topic: '语言规范、潮汐发电与信息论',
    passages: [
      passage('语言规范之争', 54, 55),
      passage('潮汐发电与水下涡轮机', 58, 59),
      passage('香农与信息论', 62, 63),
    ],
    blocks: [
      block(1, 8, 1, 56, '观点判断', 'yn'),
      block(9, 12, 1, 57, '摘要填空', 'ABCDEFGHI', '从词表中选择对应字母'),
      block(13, 13, 1, 57, '单项选择', 'ABCD'),
      block(14, 17, 2, 60, '信息匹配', 'ABCDEF', reusable),
      block(18, 22, 2, 60, '多项选择', 'ABCDEFGHIJ', '共选 5 项，每题选 1 个字母，顺序不限'),
      block(23, 26, 2, 61, '图示标注', undefined, two),
      block(27, 32, 3, 64, '信息匹配', 'ABCDEF'),
      // Printed pp. 74–75 are absent. Questions 33–40 have no prompts.
    ],
  },
  '4': {
    topic: '居里夫人、儿童自我认知与博物馆',
    passages: [
      passage('居里夫人的生平与研究', 76, 77),
      passage('幼儿的自我认知', 80, 81),
      passage('博物馆的发展', 86, 87),
    ],
    blocks: [
      block(1, 6, 1, 78, '判断题', 'tf'),
      block(7, 13, 1, 79, '笔记填空', undefined, one),
      block(14, 19, 2, 82, '信息匹配', 'ABCDEFGH', reusable),
      block(20, 23, 2, 83, '特征匹配', 'ABCDE'),
      block(24, 26, 2, 84, '摘要填空', undefined, one),
      block(27, 30, 3, 85, '段落标题匹配', 'roman7'),
      block(31, 36, 3, 88, '单项选择', 'ABCD'),
      block(37, 40, 3, 89, '判断题', 'tf'),
    ],
  },
  a: {
    topic: '求职与出行、职场规范和古宅修复',
    passages: [
      passage('招聘广告与卧铺车票', 93, 94, 96),
      passage('公司着装与员工福利', 98, 100),
      passage('古宅的火灾与修复', 102, 103),
    ],
    blocks: [
      block(1, 6, 1, 95, '特征匹配', 'ABCDEFG', '对照 PDF 第 93–94 页的招聘广告'),
      block(7, 14, 1, 97, '特征匹配', 'ABCDEFG', '对照 PDF 第 96 页的车票说明，同一字母可多次使用'),
      block(15, 21, 2, 99, '笔记填空', undefined, two),
      block(22, 27, 2, 101, '句子填空', undefined, twoAndNumber),
      block(28, 33, 3, 104, '信息匹配', 'ABCDEFGH'),
      block(34, 37, 3, 104, '简答题', undefined, three),
      block(38, 40, 3, 105, '单项选择', 'ABCD'),
    ],
  },
  b: {
    topic: '铁路出行、职业资格与个人飞行',
    passages: [
      passage('青年铁路卡与乘车须知', 107, 109),
      passage('移民的职业资格认证', 111),
      passage('个人飞行的探索', 113, 114),
    ],
    blocks: [
      block(1, 7, 1, 108, '句子填空', undefined, three),
      block(8, 14, 1, 110, '摘要填空', undefined, '最多 3 个词。第 13 题的两项用空格分隔，顺序不限'),
      block(15, 20, 2, 112, '句子填空', undefined, two),
      // Printed pp. 124–125 are absent. Preserve 28 as the first number of Section 3.
      block(28, 30, 3, 115, '单项选择', 'ABCD'),
      block(31, 35, 3, 116, '摘要填空', undefined, '从原文选词或数字，最多 1 个词和 1 个数字'),
      block(36, 40, 3, 116, '特征匹配', 'ABCD'),
    ],
  },
}
