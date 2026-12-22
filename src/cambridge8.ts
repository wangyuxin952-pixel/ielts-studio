import type { Paper } from './papers.ts'

// Physical PDF pages start at 1 in each of the two files. Printed book numbers differ.
const pages = (first: number, last: number) => Array.from({ length: last - first + 1 }, (_, i) => first + i)

type Test = {
  test: string
  listening?: {
    firstPage: number
    lastOnPage: number[]
    transcript: number[]
    topic: string
  }
  reading: {
    topic: string
    // Each entry ends at this question number. Some passages share a page with questions.
    sections: [last: number, passage: number, text: number[], questions: number][]
  }
  writing: [page: number, topic: string][]
  speaking?: [page: number, part1: string, part2: string, part3: string]
  readingKey: number
  firstEssay: number
}

const tests: Test[] = [
  {
    test: '1',
    listening: {
      firstPage: 1,
      lastOnPage: [2, 10, 18, 20, 24, 30, 37, 40],
      transcript: pages(1, 6),
      topic: '音乐节与地理学',
    },
    reading: {
      topic: '计时、空管与心理学',
      sections: [
        [8, 1, [9, 10], 11],
        [13, 1, [9, 10], 12],
        [19, 2, [14, 15], 13],
        [26, 2, [14, 15], 16],
        [30, 3, [17, 18], 19],
        [40, 3, [17, 18], 20],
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
  {
    test: '2',
    listening: {
      firstPage: 24,
      lastOnPage: [3, 10, 14, 20, 24, 30, 36, 40],
      transcript: pages(6, 11),
      topic: '保险理赔与生态研究',
    },
    reading: {
      topic: '玻璃制造、气候与嗅觉',
      sections: [
        [8, 1, [32, 33], 34],
        [13, 1, [32, 33], 35],
        [17, 2, [37, 38], 36],
        [26, 2, [37, 38], 39],
        [32, 3, [41, 42], 40],
        [34, 3, [41, 42], 42],
        [40, 3, [41, 42], 43],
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
  {
    test: '3',
    listening: {
      firstPage: 47,
      lastOnPage: [3, 8, 10, 16, 20, 26, 30, 34, 40],
      transcript: pages(11, 17),
      topic: '租房与艺术中心',
    },
    reading: {
      topic: '激光、天赋与生物钟',
      sections: [
        [6, 1, [56, 57], 58],
        [10, 1, [56, 57], 59],
        [13, 1, [56, 57], 60],
        [18, 2, [61, 62], 63],
        [26, 2, [61, 62], 64],
        [32, 3, [66, 67], 65],
        [40, 3, [66, 67], 68],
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
  {
    test: '4',
    listening: {
      firstPage: 72,
      lastOnPage: [10, 13, 20, 26, 30, 36, 40],
      transcript: pages(17, 22),
      topic: '酒店求职与岩画',
    },
    reading: {
      topic: '数学教育、生物防治与蚂蚁',
      sections: [
        [5, 1, [80, 81], 79],
        [9, 1, [80, 81], 82],
        [13, 1, [80, 81], 83],
        [17, 2, [84, 85], 86],
        [26, 2, [84, 85], 87],
        [36, 3, [88, 89], 90],
        [40, 3, [88, 89], 91],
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
  {
    test: 'a',
    reading: {
      topic: '旅游、职场与草药',
      sections: [
        [6, 1, [95], 96],
        [14, 1, [97], 98],
        [20, 2, [99], 100],
        [27, 2, [101], 102],
        [33, 3, [104, 105], 103],
        [40, 3, [104, 105], 106],
      ],
    },
    writing: [
      [107, '书信 · 搬家与邀请'],
      [107, '旅行的原因与益处'],
    ],
    readingKey: 31,
    firstEssay: 41,
  },
  {
    test: 'b',
    reading: {
      topic: '消费、环保与双语教育',
      sections: [
        [8, 1, [108], 109],
        [14, 1, [110], 111],
        [21, 2, [112, 113], 113],
        [27, 2, [114], 115],
        [38, 3, [116, 117], 118],
        [40, 3, [116, 117], 119],
      ],
    },
    writing: [
      [120, '书信 · 产品投诉'],
      [120, '男女合校与分校'],
    ],
    readingKey: 32,
    firstEssay: 43,
  },
]

export const cambridge8: Paper[] = []
for (const { test, listening, reading, writing, speaking, readingKey, firstEssay } of tests) {
  const prefix = 'c8-' + test + '-'
  const title = '剑桥 8 · ' + (listening ? 'Test ' + test : 'G 类 ' + test.toUpperCase())
  const base = { doc: 'c8', source: '剑桥套题', title } as const
  const full = { ...base, group: '整套模考', first: 1, last: 40 }
  if (listening) {
    cambridge8.push({
      ...full,
      id: prefix + 'l',
      kind: 'listening',
      minutes: 30,
      topic: listening.topic,
      pages: listening.lastOnPage.map((_, i) => listening.firstPage + i),
      answerPages: [readingKey - 1],
      transcriptPages: listening.transcript,
    })
  }
  const readingPages = new Set(reading.sections.flatMap(([, , text, question]) => [...text, question]))
  cambridge8.push({
    ...full,
    id: prefix + 'r',
    kind: 'reading',
    minutes: 60,
    topic: reading.topic,
    pages: [...readingPages].sort((a, b) => a - b),
    answerPages: [readingKey],
  })
  writing.forEach(([page, topic], i) => {
    const part = i + 1
    cambridge8.push({
      ...base,
      id: prefix + 'w' + part,
      kind: 'writing',
      group: 'Task ' + part,
      part,
      topic,
      minutes: part * 20,
      pages: [page],
      answerPages: [firstEssay + i],
    })
  })
  if (speaking) {
    for (const part of [1, 2, 3] as const) {
      cambridge8.push({
        ...base,
        id: prefix + 's' + part,
        kind: 'speaking',
        group: 'Part ' + part,
        part,
        topic: speaking[part],
        pages: [speaking[0]],
      })
    }
  }
}

export function c8Pages(paper: Paper, n: number): { text: number[]; questions?: number[]; passage?: number } {
  const test = tests.find((t) => paper.id === 'c8-' + t.test + '-' + (paper.kind === 'listening' ? 'l' : 'r'))
  if (test && n >= 1 && n <= 40) {
    if (paper.kind === 'listening' && test.listening) {
      const { firstPage, lastOnPage } = test.listening
      const section = Math.floor((n - 1) / 10)
      const activePage = lastOnPage.findIndex((last) => last >= n)
      // Start on this question's page but keep the other pages of this part accessible.
      const text = lastOnPage.flatMap((last, i) =>
        Math.floor((last - 1) / 10) === section && i !== activePage ? [firstPage + i] : []
      )
      return { text: [firstPage + activePage, ...text], passage: section + 1 }
    }
    const section = test.reading.sections.find(([last]) => last >= n)
    if (section) {
      const [, passage, text, page] = section
      return { text, questions: [page], passage }
    }
  }
  return { text: paper.pages || [] }
}

export function c8Warning(paper: Paper, n?: number) {
  if (paper.id === 'c8-1-r' && (n === undefined || n >= 31))
    return '题册第 20 页的表格扫描较模糊，涉及第 31–40 题，建议对照纸质书。'
  if (paper.id === 'c8-3-r' && (n === undefined || (n >= 14 && n <= 26)))
    return '题册第 62 页扫描不完整，第 14–26 题需对照纸质书补读第二篇文章。'
  if (paper.id === 'c8-4-l' && (n === undefined || (n >= 27 && n <= 30)))
    return '题册第 76 页扫描重影严重，第 27–30 题请对照纸质书。'
  return ''
}

// Input formats only. Leave multi-letter answers in a single response box when required.
const choices: Record<string, [from: number, to: number, options: string][]> = {
  'c8-1-l': [
    [1, 2, 'ABC'],
    [16, 18, 'ABCDEFG'],
    [19, 20, 'ABCDE'],
    [21, 24, 'ABC'],
    [25, 27, 'ABCDEFG'],
  ],
  'c8-2-l': [
    [11, 11, 'ABC'],
    [15, 24, 'ABC'],
    [31, 36, 'ABC'],
    [37, 40, 'ABCDEF'],
  ],
  'c8-3-l': [
    [9, 10, 'ABCDE'],
    [21, 34, 'ABC'],
  ],
  'c8-4-l': [
    [11, 13, 'ABC'],
    [14, 20, 'ABCDEFGH'],
    [21, 24, 'ABCDE'],
    [25, 26, 'ABC'],
    [31, 36, 'ABC'],
  ],
  'c8-1-r': [
    [1, 4, 'ABCDEFGH'],
    [5, 8, 'ABCDEF'],
    [14, 19, 'roman10'],
    [20, 26, 'tf'],
    [27, 30, 'ABCDEFG'],
  ],
  'c8-2-r': [
    [9, 13, 'tf'],
    [14, 17, 'roman9'],
    [18, 22, 'ABCDEFGHI'],
    [23, 26, 'ABC'],
    [27, 32, 'roman8'],
    [33, 36, 'ABCD'],
  ],
  'c8-3-r': [
    [1, 3, 'ABCD'],
    [7, 10, 'ABCDEFGHI'],
    [11, 13, 'yn'],
    [14, 18, 'ABCDEFGHIJK'],
    [19, 26, 'tf'],
    [27, 32, 'roman10'],
    [37, 40, 'yn'],
  ],
  'c8-4-r': [
    [1, 5, 'roman9'],
    [6, 9, 'yn'],
    [10, 17, 'ABCD'],
    [18, 21, 'yn'],
    [22, 26, 'ABCDEFGHI'],
    [27, 30, 'tf'],
    [31, 36, 'ABCD'],
  ],
  'c8-a-r': [
    [1, 3, 'ABC'],
    [7, 14, 'ABCD'],
    [28, 33, 'roman11'],
    [34, 40, 'tf'],
  ],
  'c8-b-r': [
    [1, 8, 'tf'],
    [9, 14, 'ABCD'],
    [28, 31, 'tf'],
    [32, 38, 'ABCDE'],
  ],
}
export function c8Options(paper: Paper, n: number): string[] | undefined {
  const options = choices[paper.id]?.find(([from, to]) => n >= from && n <= to)?.[2]
  return choiceLabels(options)
}

export function choiceLabels(options?: string) {
  if (!options) return
  if (options === 'tf') return ['TRUE', 'FALSE', 'NOT GIVEN']
  if (options === 'yn') return ['YES', 'NO', 'NOT GIVEN']
  if (options.startsWith('roman'))
    return ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x', 'xi'].slice(
      0,
      Number(options.slice(5))
    )
  return Array.from(options)
}

// A few General Training questions require two items for one mark.
export function c8Hint(paper: Paper, n: number): string {
  if (paper.id === 'c8-a-r' && n === 5) return '填写两项活动，用空格分隔，顺序不限'
  if (paper.id === 'c8-b-r' && n >= 39) return '填写两个字母，用空格分隔，顺序不限'
  return '按题目要求填写答案'
}
