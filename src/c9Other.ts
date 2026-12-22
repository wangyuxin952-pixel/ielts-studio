// One-based pages in the two scanned PDFs. Each listening entry ends at
// the last question on a physical page, even when a part spans two pages.
type Test9 = {
  listening?: {
    firstPage: number
    lastOnPage: number[]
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

export const other9: Record<string, Test9> = {
  '1': {
    listening: {
      firstPage: 1,
      lastOnPage: [10, 16, 20, 27, 30, 37, 40],
      // Pages 4 and 5 both show printed page 134.
      transcript: [1, 2, 3, 4, 6, 7],
      topic: '餐厅求职、体育用品店、课程反馈与鲸豚搁浅',
      choices: [
        [17, 18, 'ABC'],
        [19, 20, 'ABCDE'],
        [21, 30, 'ABC'],
      ],
    },
    writing: [
      [21, '地图 · 海岛旅游开发前后'],
      [22, '小学开始学习外语的利弊'],
    ],
    speaking: [23, '游戏', '喜欢的露天集市', '集市购物与消费习惯'],
    listeningKey: 23,
    readingKey: 24,
    firstEssay: 33,
  },
  '2': {
    listening: {
      firstPage: 24,
      lastOnPage: [7, 10, 16, 20, 24, 30, 36, 40],
      transcript: [7, 8, 9, 10, 11],
      topic: '宿舍申请、公园导览、自主学习中心与企业文化',
      choices: [
        [14, 16, 'ABC'],
        [17, 20, 'ABCDEFGHI'],
        [21, 24, 'ABC'],
      ],
    },
    writing: [
      [44, '柱状图 · 英国各类电话通话时长'],
      [45, '高中是否应强制开展无偿社区服务'],
    ],
    speaking: [46, '赠送礼物', '新鲜或刺激的经历', '尝试与学习新事物'],
    listeningKey: 25,
    readingKey: 26,
    firstEssay: 35,
  },
  '3': {
    listening: {
      firstPage: 47,
      lastOnPage: [5, 10, 13, 20, 30, 32, 40],
      transcript: [12, 13, 14, 15, 16, 17],
      topic: '海岛度假、铁路主题公园、学习辅导与地下住宅',
      choices: [
        [11, 13, 'ABC'],
        [14, 18, 'ABCDEFGH'],
        [31, 32, 'ABC'],
      ],
    },
    writing: [
      [65, '饼图 · 也门和意大利的人口年龄结构'],
      [66, '体育设施与公共健康'],
    ],
    speaking: [67, '打电话', '一次难忘的旅程', '日常出行与跨国旅行'],
    listeningKey: 27,
    readingKey: 28,
    firstEssay: 37,
  },
  '4': {
    listening: {
      firstPage: 68,
      lastOnPage: [6, 10, 13, 20, 25, 30, 36, 40],
      transcript: [17, 18, 19, 20, 21, 22],
      topic: '医疗中心、度假屋设施、海外学习与城市花园野生动物',
      choices: [
        [5, 6, 'ABCDE'],
        [11, 13, 'ABCDE'],
        [14, 18, 'ABCDEFG'],
        [21, 22, 'ABC'],
        [31, 36, 'ABC'],
      ],
    },
    writing: [
      [90, '折线图 · 美国能源消耗与预测'],
      [91, '语言消失对生活的影响'],
    ],
    speaking: [92, '自行车', '一位乐于助人的人', '社区互助与公共服务'],
    listeningKey: 29,
    readingKey: 30,
    firstEssay: 39,
  },
  a: {
    writing: [
      [106, '书信 · 请假与工作交接'],
      [106, '成为名人的利弊'],
    ],
    readingKey: 31,
    firstEssay: 41,
  },
  b: {
    writing: [
      [117, '书信 · 旅行失物保险索赔'],
      [117, '青少年与成年人谁更幸福'],
    ],
    readingKey: 32,
    firstEssay: 43,
  },
}
