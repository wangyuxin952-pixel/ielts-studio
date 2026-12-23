// All page numbers refer to the physical pages in the two scans.
import type { OtherTest } from './indexedBook.ts'

export const other10: Record<string, OtherTest> = {
  '1': {
    listening: {
      firstPage: 1,
      lastOnPage: [6, 10, 12, 20, 25, 30, 40],
      transcript: [1, 2, 3, 4, 5],
      topic: '美国自驾游、休闲俱乐部、设计大赛与白灵熊保护',
      choices: [
        [11, 12, 'ABCDE'],
        [21, 25, 'ABC'],
      ],
    },
    writing: [
      [19, '饼图 · 澳大利亚家庭能耗与温室气体排放'],
      [20, '儿童是非观与惩罚方式'],
    ],
    speaking: [21, '周末生活', '一位有特长的熟人', '技能培养与薪酬'],
    listeningKey: 22,
    readingKey: 23,
    firstEssay: 32,
  },
  '2': {
    listening: {
      firstPage: 22,
      lastOnPage: [7, 10, 14, 20, 24, 30, 39, 40],
      transcript: [6, 7, 8, 9, 10],
      topic: '交通调查、城市建设、探险家生平与管理趋势',
      choices: [
        [11, 14, 'ABC'],
        [15, 20, 'ABCDEFGHI'],
        [21, 24, 'ABCDE'],
        [25, 30, 'ABC'],
      ],
    },
    writing: [
      [41, '表格 · 公平贸易咖啡和香蕉的销售额'],
      [42, '大学选课自由与实用性'],
    ],
    speaking: [43, '音乐', '住处附近的商店', '社区商业与创业'],
    listeningKey: 24,
    readingKey: 25,
    firstEssay: 34,
  },
  '3': {
    listening: {
      firstPage: 44,
      lastOnPage: [10, 15, 20, 25, 30, 35, 40],
      transcript: [11, 12, 13, 14, 15, 16],
      topic: '托育登记、海豚保护、戏剧课程与领导力',
      choices: [
        [11, 12, 'ABCDE'],
        [13, 15, 'ABC'],
        [16, 20, 'ABCD'],
        [21, 25, 'ABC'],
        [26, 30, 'ABCDEFG'],
      ],
    },
    writing: [
      [62, '柱状图 · 英国未从事全职工作的毕业生去向'],
      [63, '商品全球化与各国趋同'],
    ],
    speaking: [64, '旅行', '一个熟悉的孩子', '亲子关系与儿童课余活动'],
    listeningKey: 26,
    readingKey: 27,
    firstEssay: 36,
  },
  '4': {
    listening: {
      firstPage: 65,
      // Printed pages 82 and 83 are absent. Section 3 starts on PDF page 67.
      lastOnPage: [6, 10, 24, 30, 33, 40],
      missing: [11, 20],
      transcript: [16, 17, 18, 19, 20, 21],
      topic: '房屋维修、实习安排与纳米技术',
      choices: [
        [21, 24, 'ABCDE'],
        [25, 30, 'ABCDEFG'],
        [31, 33, 'ABC'],
      ],
    },
    writing: [
      [84, '流程图 · 三文鱼的生命周期'],
      [85, '博物馆收取门票的利弊'],
    ],
    speaking: [86, '中学生活', '未来想拥有的物品', '消费欲望与成功观'],
    listeningKey: 28,
    readingKey: 29,
    firstEssay: 38,
  },
  a: {
    writing: [
      [99, '书信 · 请朋友帮忙寻找留学期间的兼职'],
      [99, '犯罪增多的原因与对策'],
    ],
    readingKey: 30,
    firstEssay: 40,
  },
  b: {
    writing: [
      [112, '书信 · 致谢餐厅的菜品与服务'],
      [112, '孩子拥有大量玩具的利弊'],
    ],
    readingKey: 31,
    firstEssay: 42,
  },
}
