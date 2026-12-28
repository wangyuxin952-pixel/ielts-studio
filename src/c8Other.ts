import type { OtherTest } from './indexedBook.ts'

// Physical PDF pages start at 1 in each of the two files. Printed book numbers differ.
const pages = (first: number, last: number) => Array.from({ length: last - first + 1 }, (_, i) => first + i)

export const other8: Record<string, OtherTest> = {
  '1': {
    listening: {
      firstPage: 1,
      lastOnPage: [2, 10, 18, 20, 24, 30, 37, 40],
      transcript: pages(1, 6),
      topic: '音乐节与地理学',
      choices: [
        [1, 2, 'ABC'],
        [16, 18, 'ABCDEFG'],
        [19, 20, 'ABCDE'],
        [21, 24, 'ABC'],
        [25, 27, 'ABCDEFG'],
      ],
    },
    writing: [
      [21, '农业用地退化'],
      [22, '家庭与学校的教育责任'],
    ],
    speaking: [23, '邻里关系', '问卷调查经历', '提问和调查'],
    readingKey: 24,
    firstEssay: 33,
  },
  '2': {
    listening: {
      firstPage: 24,
      lastOnPage: [3, 10, 14, 20, 24, 30, 36, 40],
      transcript: pages(6, 11),
      topic: '保险理赔与生态研究',
      choices: [
        [11, 11, 'ABC'],
        [15, 24, 'ABC'],
        [31, 36, 'ABC'],
        [37, 40, 'ABCDEF'],
      ],
    },
    writing: [
      [44, '学校开支变化'],
      [45, '技术与人际关系'],
    ],
    speaking: [46, '报刊杂志', '喜欢的餐厅', '外出用餐与食品生产'],
    readingKey: 26,
    firstEssay: 35,
  },
  '3': {
    listening: {
      firstPage: 47,
      lastOnPage: [3, 8, 10, 16, 20, 26, 30, 34, 40],
      transcript: pages(11, 17),
      topic: '租房与艺术中心',
      choices: [
        [9, 10, 'ABCDE'],
        [21, 34, 'ABC'],
      ],
    },
    writing: [
      [69, '水泥与混凝土生产'],
      [70, '油价与交通污染'],
    ],
    speaking: [71, '花卉', '印象深刻的会议', '会议与国际交流'],
    readingKey: 28,
    firstEssay: 37,
  },
  '4': {
    listening: {
      firstPage: 72,
      lastOnPage: [10, 13, 20, 26, 30, 36, 40],
      transcript: pages(17, 22),
      topic: '酒店求职与岩画',
      missing: [27, 30],
      choices: [
        [11, 13, 'ABC'],
        [14, 20, 'ABCDEFGH'],
        [21, 24, 'ABCDE'],
        [25, 26, 'ABC'],
        [31, 36, 'ABC'],
      ],
    },
    writing: [
      [92, '货运方式变化'],
      [93, '体重与健康'],
    ],
    speaking: [94, '电视节目', '儿时的家庭友人', '友情与影响'],
    readingKey: 30,
    firstEssay: 39,
  },
  a: {
    writing: [
      [107, '书信 · 搬家与邀请'],
      [107, '旅行的原因与益处'],
    ],
    readingKey: 31,
    firstEssay: 41,
  },
  b: {
    writing: [
      [120, '书信 · 产品投诉'],
      [120, '男女合校与分校'],
    ],
    readingKey: 32,
    firstEssay: 43,
  },
}
