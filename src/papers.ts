import { drills, unitFor, gradeDaily, entries } from './dailyBank.ts'
import { book9 } from './cambridge9.ts'
import { book10 } from './cambridge10.ts'
import { book8 } from './cambridge8.ts'
// Public metadata only. The source files, page annotations and answer keys stay on the device.
export const docs: Record<string, { title: string; url: string; pages?: number }> = {
  c10: { title: '剑桥雅思 10 · 题册', url: '', pages: 112 },
  c10key: { title: '剑桥雅思 10 · 答案与听力原文', url: '', pages: 43 },
  c9: { title: '剑桥雅思 9 · 题册', url: '', pages: 117 },
  c9key: { title: '剑桥雅思 9 · 答案与听力原文', url: '', pages: 44 },
  c8: { title: '剑桥雅思 8 · 题册', url: '', pages: 120 },
  c8key: { title: '剑桥雅思 8 · 答案与听力原文', url: '', pages: 44 },
  lfull: {
    title: '听力样卷 · 大字版题册',
    url: 'https://ielts.org/cdn/ielts-access-arrangements-sample-tests/ielts-modified-large-print/ielts-listening-access-arrangement-modified-large-print-question-paper.pdf',
    pages: 16,
  },
  lkey: {
    title: '听力样卷 · 答案册',
    url: 'https://ielts.org/cdn/ielts-access-arrangements-sample-tests/ielts-modified-large-print/ielts-listening-access-arrangement-modified-large-print-answer-key.pdf',
    pages: 2,
  },
  lsample: {
    title: '听力专项 · 题目、原文与答案',
    url: 'https://ielts.org/cdn/Sample-tests/ielts-listening-sample-tasks-2023.pdf',
    pages: 33,
  },
  sret: {
    title: '口语退役题卡 · 研究报告附录 3',
    pages: 42,
    url: 'https://ielts.org/cdn/Research/exploring-difficulty-in-speaking-tasks-an-intra-task-perspective-wier-et-al-2006.pdf',
  },
  spart: {
    title: '口语官方样题 · Part 1–3',
    pages: 7,
    url: 'https://ielts.org/cdn/ielts-downloadable-assets/ielts-sample-tests/ielts-speaking-sample-tasks-2023.pdf',
  },
  wret: {
    title: '写作退役题 · 研究报告附录 1',
    pages: 47,
    url: 'https://ielts.org/cdn/Research/researching-participants-taking-ielts-academic-writing-task-2-in-paper-and-computer-mode-chan-et-al-2017.pdf',
  },
  w16: {
    title: '剑桥 16 Test 1 · 研究报告附录 C',
    pages: 70,
    url: 'https://ielts.org/cdn/ielts-research-reports/comparability-ielts-academic-writing-tasks-saricaoglu-et-al-sept-2024.pdf',
  },
  wsample: {
    title: '学术写作样题与考官点评',
    pages: 26,
    url: 'https://ielts.org/cdn/Sample-tests/ielts-academic-writing-sample-tasks-2023.pdf',
  },
  rskills: {
    title: '学术阅读 · 13 组题型专项',
    pages: 46,
    url: 'https://ielts.org/cdn/Sample-tests/ielts-academic-reading-sample-tasks-2023.pdf',
  },
  rtext: {
    title: '学术阅读 · 文章册',
    pages: 16,
    url: 'https://ielts.org/cdn/ielts-access-arrangements-sample-tests/ielts-modified-large-print/ielts-academic-reading-access-arrangement-modified-large-print-text-booklet.pdf',
  },
  rquestions: {
    title: '学术阅读 · 题目册',
    pages: 16,
    url: 'https://ielts.org/cdn/ielts-access-arrangements-sample-tests/ielts-modified-large-print/ielts-academic-reading-access-arrangement-modified-large-print-question-booklet.pdf',
  },
  rkey: {
    title: '学术阅读 · 答案册',
    pages: 2,
    url: 'https://ielts.org/cdn/ielts-access-arrangements-sample-tests/ielts-modified-large-print/ielts-academic-reading-access-arrangement-modified-large-print-sample-test-answer-key.pdf',
  },
  c20: {
    title: '剑桥雅思 20 · 学术类',
    url: 'https://shop.cambridge.org/english/product/2700250101',
  },
  c21: {
    title: '剑桥雅思 21 · 学术类',
    url: 'https://shop.cambridge.org/english/product/2700255600',
  },
}

export type Skill = 'listening' | 'speaking' | 'writing' | 'reading'
export type Paper = {
  id: string
  title: string
  doc: string
  kind: Skill
  group: string
  topic: string
  source: '退役真题' | '官方样题' | '剑桥套题' | '原创仿真题'
  minutes?: number
  pages?: number[]
  answerPages?: number[]
  // A partial scan can omit a range in the middle of a paper.
  questionIds?: number[]
  keyId?: string
  skills?: string[]
  first?: number
  last?: number
  part?: number
  promptNumber?: number
  transcriptPages?: number[]
  audioUrl?: string
}
export type Results = { score?: number; total?: number; wrong?: number[] }
export type PaperAttempt = Results & {
  id: string
  paperId: string
  questionIds?: number[]
  retry?: boolean
  section?: number
  daily?: boolean
  interrupted?: boolean
  examId?: string
  done?: number
  mode: 'study' | 'timed'
  values: Record<string, any>
  started: number
  deadline?: number
}
export type PracticeData = Record<string, any>
export type PaperContext = {
  userKey: string
  addWord: (word: string, example?: string, source?: string) => void
  notify: (msg: string) => void
  collect: (text: string, source: string, type?: string, comment?: string) => void
  data: PracticeData
  save: (patch: PracticeData) => void
}
export type PaperProps = {
  initialQuestion?: number
  exam?: boolean
  p: PaperContext
  paper: Paper
  attempt: PaperAttempt
  history: PaperAttempt[]
  patch: (values: PracticeData, summary?: Results) => void
  finish: (values?: PracticeData, summary?: Results) => void
}

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i)

const retiredSpeaking = [
  '印象深刻的城市',
  '参加过的比赛',
  '兼职工作',
  '参观展览',
  '校园趣事',
  '影响你的老师',
  '电影与电视节目',
  '难忘的经历',
  '珍贵的物品',
]
const writing: [string, number, number, string, string, number[]?][] = [
  ['w16', 65, 1, '家电普及与家务时间', '双折线图'],
  ['w16', 66, 2, '探寻房屋的历史', '原因与方法'],
  ['wret', 37, 2, '儿童有偿劳动', '双边讨论'],
  ['wret', 39, 2, '入乡随俗与文化差异', '双边讨论'],
  ['wsample', 3, 1, '英国继续教育人数', '柱状图', [9, 10]],
  ['wsample', 4, 1, '广播与电视受众变化', '折线图', [11, 12]],
  ['wsample', 5, 1, '建筑用砖的制造', '流程图', range(13, 17)],
  ['wsample', 6, 2, '家庭经济条件与成长', '观点论述', range(18, 22)],
  ['wsample', 7, 2, '国际旅游与居民生活', '利弊分析', range(23, 26)],
]
const skills: [string, number, number, number, number, number][] = [
  ['特征匹配', 7, 10, 3, 4, 5],
  ['表格填空', 9, 13, 6, 7, 8],
  ['流程图填空', 1, 3, 9, 10, 11],
  ['判断题 · True / False / Not Given', 1, 3, 12, 13, 14],
  ['段落标题匹配', 1, 4, 15, 17, 18],
  ['句尾匹配', 1, 3, 19, 21, 22],
  ['多项选择', 1, 4, 24, 25, 26],
  ['单项选择', 1, 4, 27, 28, 29],
  ['笔记填空', 1, 6, 30, 32, 33],
  ['句子填空', 1, 5, 34, 36, 37],
  ['摘要填空 · 选词', 1, 4, 38, 39, 40],
  ['摘要填空 · 原文取词', 1, 5, 41, 42, 43],
  ['图示标注', 1, 5, 44, 45, 46],
]
const passages: [string, number, number, number, number][] = [
  ['沙蚕与新材料', 1, 13, 2, 4],
  ['考古学的性质与目标', 14, 26, 5, 8],
  ['运动心理与竞技表现', 27, 40, 9, 12],
]

const listening: [string, number, number, number, number, number, number, string][] = [
  ['表单填空', 1, 1, 8, 3, 3, 7, '1-form-completion'],
  ['单项选择', 1, 9, 10, 8, 8, 10, '2-multiple-choice'],
  ['简答题', 2, 11, 16, 11, 11, 13, '3-short-answer-questions'],
  ['句子填空', 3, 27, 30, 14, 14, 17, '4-sentence-completion'],
  ['课程匹配', 3, 21, 25, 18, 18, 21, '5-matching'],
  ['酒店匹配', 1, 1, 4, 22, 22, 25, '6-matching'],
  ['地图标注', 2, 11, 15, 26, 26, 28, '7-plan-map-diagram-labelling'],
  ['笔记与表格填空', 2, 11, 20, 29, 30, 33, '8-note-completion'],
]
export const papers: Paper[] = [
  {
    id: 'l-full',
    title: '听力全卷 · 大字版',
    kind: 'listening',
    doc: 'lfull',
    source: '官方样题',
    first: 1,
    last: 40,
    pages: range(4, 15),
    group: '整卷精听',
    topic: '4 节 · 每节听两遍',
    audioUrl:
      'https://ielts.org/cdn/ielts-access-arrangements-sample-tests/ielts-modified-large-print/ielts-listening-access-arrangements-audio.mp3',
  },
  ...listening.map(
    ([title, part, first, last, from, to, key, slug], i): Paper => ({
      id: 'l-s' + (i + 1),
      kind: 'listening',
      doc: 'lsample',
      title,
      source: '官方样题',
      first,
      last,
      group: '题型专项',
      topic: 'Part ' + part,
      part,
      pages: range(from, to),
      answerPages: [key],
      transcriptPages: range(to + 1, key - 1),
      audioUrl: 'https://ielts.org/cdn/Sample-tests/Listening/ielts-listening-sample-task-' + slug + '.mp3',
    })
  ),
  ...book8.papers,
  ...book9.papers,
  ...book10.papers,
  ...retiredSpeaking.map(
    (title, i): Paper => ({
      id: 's-card-' + (i + 1),
      title,
      doc: 'sret',
      pages: [34],
      source: '退役真题',
      kind: 'speaking',
      part: 2,
      promptNumber: i + 1,
      group: 'Part 2',
      topic: '题卡 ' + (i + 1),
    })
  ),
  ...['家乡与居住地', '重要的个人物品', '社会地位与广告'].map(
    (title, i): Paper => ({
      id: 's-part-' + (i + 1),
      title,
      doc: 'spart',
      pages: [[3, 5, 6][i]],
      source: '官方样题',
      kind: 'speaking',
      part: i + 1,
      group: 'Part ' + (i + 1),
      topic: ['日常问答', '题卡 9 同题追问', '深入讨论'][i],
      answerPages: [[3, 4], [5], [6, 7]][i],
    })
  ),
  ...writing.map(
    ([doc, page, part, title, topic, answerPages]): Paper => ({
      id: doc + '-' + page,
      title,
      doc,
      pages: [page],
      answerPages,
      kind: 'writing',
      part,
      group: 'Task ' + part,
      source: doc === 'wsample' ? '官方样题' : '退役真题',
      minutes: part === 1 ? 20 : 40,
      topic,
    })
  ),
  {
    id: 'r-full',
    title: '学术阅读全卷',
    kind: 'reading',
    doc: 'rtext',
    pages: range(2, 12),
    first: 1,
    last: 40,
    group: '整套模考',
    topic: '3 篇文章',
    source: '官方样题',
    minutes: 60,
  },
  ...passages.map(
    ([title, first, last, from, to], i): Paper => ({
      id: 'r-p' + (i + 1),
      title,
      kind: 'reading',
      doc: 'rtext',
      pages: range(from, to),
      first,
      last,
      group: '分篇练习',
      topic: 'Passage ' + (i + 1),
      source: '官方样题',
      minutes: 20,
    })
  ),
  ...skills.map(
    ([title, first, last, from, to, key], i): Paper => ({
      id: 'r-s' + (i + 1),
      title,
      kind: 'reading',
      doc: 'rskills',
      pages: range(from, to),
      answerPages: [key],
      first,
      last,
      group: '题型专项',
      topic: '专项 ' + (i + 1),
      source: '官方样题',
      minutes: Math.ceil((last - first + 1) * 1.5),
    })
  ),
]
for (const book of [20, 21]) {
  const doc = 'c' + book
  for (const test of range(1, 4)) {
    const id = doc + '-' + test + '-'
    const title = '剑桥 ' + book + ' · Test ' + test
    const source = '剑桥套题'
    const topic = '自备教材'
    papers.push({
      doc,
      id: id + 'l',
      title,
      source,
      kind: 'listening',
      first: 1,
      last: 40,
      group: '整套模考',
      topic,
      minutes: 30,
    })
    papers.push({
      doc,
      id: id + 'r',
      title,
      source,
      kind: 'reading',
      first: 1,
      last: 40,
      group: '整套模考',
      topic,
      minutes: 60,
    })
    for (const part of [1, 2, 3]) {
      papers.push({
        doc,
        id: id + 's' + part,
        title,
        source,
        kind: 'speaking',
        part,
        group: 'Part ' + part,
        topic,
      })
      if (part < 3)
        papers.push({
          doc,
          id: id + 'w' + part,
          title,
          source,
          kind: 'writing',
          part,
          group: 'Task ' + part,
          topic,
          minutes: part === 1 ? 20 : 40,
        })
    }
  }
}
// Per-paper supplemental scans never change the verified key or the grading denominator.
export const supplementId = (paper: Paper) => 'extra-' + (paper.keyId || paper.id)
for (const p of papers) {
  if (p.first && /^c(8|9|10)-[1234ab]-[lr]$/.test(p.id) && p.questionIds && p.questionIds.length < 40) {
    docs[supplementId(p)] = {
      title: p.title + (p.kind === 'reading' ? ' 阅读' : ' 听力') + ' · 补充页',
      url: '',
    }
  }
}
const indexed = new Map([
  ['c8', book8],
  ['c9', book9],
  ['c10', book10],
])
export const indexedBook = (doc: string) => indexed.get(doc)
export const isGeneral = (paper: Paper) => /^c\d+-[ab]-/.test(paper.id)
export const localBooks = [...indexed.keys()]
export const isBook = (doc: string) => localBooks.includes(doc)
export const materials = (paper: Paper) =>
  isBook(paper.doc) && paper.kind !== 'speaking'
    ? [paper.doc, paper.doc + 'key']
    : paper.doc === 'lfull'
      ? ['lfull', 'lkey']
      : paper.doc === 'rtext'
        ? ['rtext', 'rquestions', 'rkey']
        : [paper.doc]
export const allPapers = [...papers, ...drills]
export const attemptKey = (id: string) => 'paperAttempt:' + id
export const favKey = (id: string) => 'paperFav:' + id

export const attemptsOf = (data: PracticeData): PaperAttempt[] =>
  Object.keys(data)
    .filter((k) => k.startsWith('paperAttempt:'))
    .map((k) => data[k])
    .filter((a) => a?.values && a.id && a.paperId && Number.isFinite(a.started))
    .sort((a, b) => b.started - a.started)

export function updateAttempt(
  data: PracticeData,
  id: string,
  values: PracticeData,
  results: Results = {},
  finish = false,
  now = Date.now()
): PracticeData {
  const key = attemptKey(id)
  const prev: PaperAttempt = data[key]
  const paper = allPapers.find((x) => x.id === prev?.paperId)
  if (!prev || !paper || (finish && prev.done)) return {}
  const expired = !prev.done && prev.deadline && prev.deadline <= now
  const done = prev.done || (expired ? prev.deadline : finish ? now : undefined)
  const next: PaperAttempt = {
    ...prev,
    ...(expired ? {} : results),
    done,
    values: expired ? prev.values : { ...prev.values, ...values },
  }
  const unit = unitFor(paper.id)
  if (unit && done && !prev.done) {
    const graded = gradeDaily(
      unit,
      prev.questionIds || entries(unit).map((e) => e.n),
      next.values.answers || {}
    )
    if (graded) {
      const { marks, groups, over, ...result } = graded
      Object.assign(next, result)
      next.values = { ...next.values, marks, groups, over }
    }
  }
  if (next.values.audioInterrupted) next.interrupted = true
  const patch: PracticeData = { [key]: next }
  if (done && !prev.examId && (!prev.done || prev.score !== next.score || prev.total !== next.total)) {
    const log = {
      paperAttemptId: id,
      title:
        (prev.retry ? '错题重练' : prev.section ? '分节练习 · Part ' + prev.section : paper.group) +
        ' · ' +
        paper.title,
      kind: paper.kind,
      at: done,
      elapsed: Math.max(0, Math.round((done - prev.started) / 1000)),
      ...(next.score != null ? { score: next.score, total: next.total } : {}),
    }
    patch.logs = [log, ...(data.logs || []).filter((l: PracticeData) => l.paperAttemptId !== id)].sort(
      (a, b) => b.at - a.at
    )
  }
  return patch
}

export function expireAttempts(data: PracticeData, now: number) {
  const changes: PracticeData = {}
  for (const attempt of attemptsOf(data)) {
    if (attempt.done || !attempt.deadline || attempt.deadline > now) continue
    Object.assign(changes, updateAttempt({ ...data, ...changes }, attempt.id, {}, {}, true, now))
  }
  return changes
}
