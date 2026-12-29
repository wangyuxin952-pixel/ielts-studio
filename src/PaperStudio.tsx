import { useMemo, useEffect, useState, type ReactNode } from 'react'
import {
  ArrowLeft,
  BookOpen,
  Bookmark,
  Check,
  ChevronRight,
  Clock,
  ExternalLink,
  FileText,
  FolderOpen,
  History,
  Layers,
  Shuffle,
  Trash2,
  Upload,
} from 'lucide-react'
import { unitFor, drills as originals } from './dailyBank'
import { DailySetup } from './DailyHub'
import { DailySession } from './DailySession'
import PaperOral from './PaperOral'
import PaperReading from './PaperReading'
import { detectPdf, importPdf, removePdf, hasPdf, importPack, fetchOfficial } from './pdfFiles'
import { SoundCheck } from './PaperAudio'
import { attemptPaper, idsFor, statusOf } from './review'
import { uid } from './model'
import {
  attemptsOf,
  attemptKey,
  docs,
  favKey,
  isBook,
  isGeneral,
  indexedBook,
  localBooks,
  materials,
  papers,
  updateAttempt,
  type Paper,
  type PaperAttempt,
  type PaperContext,
  type PaperProps,
  type PracticeData,
  type Skill,
} from './papers'
import './paperStudio.css'

type Props = {
  p: PaperContext
  kind: Skill
  children: ReactNode
  changePractice: (make: (data: PracticeData) => PracticeData) => void
}
const when = (time: number) =>
  new Date(time).toLocaleString('zh-CN', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
const tips = {
  listening: '先选整卷或题型专项，边听边答。交卷后核对答案、记录错因，再精听难句。',
  speaking: '9 张退役题卡和 3 组官方样题。选一道题，录下回答，再回听自评。',
  reading: '官方样卷可以整套练，也可以分篇做。另有 13 组专项，交卷后核对答案。',
  writing: '4 道退役真题和 5 道官方样题。写作样题交卷后可查看考生答卷和考官点评。',
}

export function useFiles(owner: string) {
  const [files, setFiles] = useState<string[]>([])
  useEffect(() => {
    let revision = 0
    async function refresh() {
      const current = ++revision
      const keys = Object.keys(docs)
      const ready = await Promise.all(keys.map((key) => hasPdf(owner, key).catch(() => false)))
      if (current === revision) setFiles(keys.filter((_, i) => ready[i]))
    }
    refresh()
    window.addEventListener('paperfiles', refresh)
    return () => {
      revision++
      window.removeEventListener('paperfiles', refresh)
    }
  }, [owner])
  return files
}

export function Materials({
  owner,
  items,
  files,
  expand = false,
}: {
  owner: string
  items: string[]
  files: string[]
  expand?: boolean
}) {
  const [busy, setBusy] = useState(false)
  const [status, message] = useState('')
  const [expanded, toggle] = useState(expand)
  const count = items.filter((id) => files.includes(id)).length
  const local = isBook(items[0])
  const official = items.filter(
    (id) => id.startsWith('l') && docs[id].url.startsWith('https://ielts.org/cdn/') && !files.includes(id)
  )
  async function download() {
    setBusy(true)
    const failed: string[] = []
    for (const doc of official) {
      message('正在从 IELTS 官网获取' + docs[doc].title + '…')
      try {
        await fetchOfficial(owner, doc)
      } catch {
        failed.push(docs[doc].title)
      }
    }
    message(
      failed.length
        ? '未下载成功的资料有 ' + failed.join('、') + '。请打开对应官方 PDF 后手动导入。'
        : '题册已保存到本机，播放官方录音时需要联网。'
    )
    setBusy(false)
  }
  async function upload(list: File[], specific?: string) {
    if (!list.length) return
    setBusy(true)
    const issues: string[] = []
    let saved = 0
    const imported: string[] = []
    for (const file of list) {
      message('正在识别 ' + file.name)
      try {
        if (!specific && /\.ielts$/i.test(file.name)) {
          const book = await importPack(owner, file, message)
          imported.push(
            book !== 'c8'
              ? '剑桥 ' + book.slice(1) + ' 已导入。听读可自动判分，口语和写作已就绪。'
              : '剑桥 8 和官方听力已导入，含判分数据和 9 段官方录音。'
          )
          continue
        }
        const doc = specific || (await detectPdf(file))
        if (!doc) throw Error('无法自动匹配，请在对应资料旁单独导入。')
        if (
          files.includes(doc) &&
          !confirm('替换「' + docs[doc].title + '」？更换版本将移除旧文件上的标记和精读笔记。')
        )
          continue
        await importPdf(owner, doc, file)
        saved++
      } catch (e) {
        issues.push(file.name + ' · ' + (e instanceof Error ? e.message : '导入失败，请重试。'))
      }
    }
    message(
      [...imported, saved ? '已保存 ' + saved + ' 份资料到本机。' : '', ...issues].filter(Boolean).join(' ')
    )
    setBusy(false)
  }
  function picker(doc?: string, pack = false) {
    const ready = doc && files.includes(doc)
    return (
      <label className={'ps-upload' + (doc ? ' ps-minor' : '')}>
        <Upload />
        {pack ? '导入个人资料包' : doc ? (ready ? '替换' : '导入') : '批量导入 PDF'}
        <input
          aria-label={pack ? '导入个人资料包' : doc ? '导入' + docs[doc].title : '批量导入 PDF'}
          type="file"
          accept={pack ? '.ielts' : doc ? '.pdf,application/pdf' : '.pdf,application/pdf,.ielts'}
          multiple={!doc && !pack}
          disabled={busy}
          onChange={(e) => {
            const list = Array.from(e.currentTarget.files || [])
            e.currentTarget.value = ''
            void upload(list, doc)
          }}
        />
      </label>
    )
  }
  return (
    <section className="ps-files">
      <div className="pr-row">
        <button className="ps-flat ps-expand" aria-expanded={expanded} onClick={() => toggle(!expanded)}>
          <FolderOpen /> {expand ? '本题资料' : '本机资料库'}{' '}
          <small>
            {count} / {items.length} 已导入
          </small>
          <ChevronRight />
        </button>
        <div className="pr-actions">
          {official.length > 0 && items.some((id) => id.startsWith('l')) && (
            <button className="pr-primary" disabled={busy} onClick={download}>
              从官网下载{expand ? '本题资料' : '听力题册'}
            </button>
          )}
          {(!expand || local) && picker(undefined, true)}
          {items.length > 1 && picker()}
        </div>
      </div>
      {!expanded && <small>个人资料包在听说读写中共用，仅存本机。展开资料库可管理 PDF。</small>}
      {expanded && (
        <>
          <p>
            {local
              ? '剑桥 ' +
                items[0].slice(1) +
                ' 使用 ' +
                docs[items[0]].pages +
                ' 页题册和 ' +
                docs[items[0] + 'key'].pages +
                ' 页答案册。自动判分请导入个人资料包。'
              : docs[items[0]].pages
                ? '点击「官方 PDF」下载原文件，导入一次即可在这里看题。'
                : '可用自备纸质书或导入已有的教材 PDF，练习时自行选择对应页码。'}
            PDF 和页面标记仅保存在当前浏览器，换设备需重新导入。
          </p>
          {items.map((id) => {
            const doc = docs[id]
            const ready = files.includes(id)
            return (
              <div key={id} className="ps-doc">
                <span>
                  {ready ? <Check className="ps-green" /> : <FileText />}
                  {doc.title}
                </span>
                <div className="pr-actions">
                  {doc.url && (
                    <a href={doc.url} target="_blank" rel="noopener noreferrer">
                      {doc.pages ? '官方 PDF' : '教材官网'} <ExternalLink />
                    </a>
                  )}
                  {picker(id)}
                  {ready && (
                    <button
                      className="ps-flat"
                      aria-label={'移除' + doc.title}
                      disabled={busy}
                      onClick={async () => {
                        if (!confirm('从本机移除「' + doc.title + '」和页面标记？作答记录会保留。')) return
                        try {
                          await removePdf(owner, id)
                          message('已从本机移除资料。')
                        } catch {
                          message('移除失败，请重试。')
                        }
                      }}
                    >
                      <Trash2 />
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </>
      )}
      {status && <small role="status">{status}</small>}
    </section>
  )
}

function Fav({ p, paper }: { p: PaperContext; paper: Paper }) {
  const key = favKey(paper.id),
    selected = !!p.data[key]
  return (
    <button
      className="ps-flat ps-fav"
      aria-label={(selected ? '取消收藏' : '收藏') + paper.title}
      aria-pressed={selected}
      onClick={() => p.save({ [key]: !selected })}
    >
      <Bookmark fill={selected ? 'currentColor' : 'none'} />
    </button>
  )
}

function meta(paper: Paper) {
  const n = paper.questionIds?.length ?? (paper.first && paper.last ? paper.last - paper.first + 1 : 0)
  return [paper.topic, n && n + ' 题', paper.minutes && paper.minutes + ' 分钟'].filter(Boolean).join(' · ')
}

function result(a: PaperAttempt) {
  if (!a.done) return '进行中'
  if (a.score != null) return statusOf(a) + ' · ' + a.score + ' / ' + a.total
  if (statusOf(a) !== '已完成') return statusOf(a)
  if (a.values.draft)
    return (a.values.draft.match(/[a-z]+(?:['’–-][a-z]+)*|\d+(?:[.,]\d+)*/gi) || []).length + ' 词'
  if (a.values.clipTimes?.length) return a.values.clipTimes.length + ' 段录音'
  return '已完成'
}
function Countdown({ deadline }: { deadline: number }) {
  const [now, tick] = useState(Date.now)
  useEffect(() => {
    const id = setInterval(() => tick(Date.now()), 500)
    return () => clearInterval(id)
  }, [])
  const seconds = Math.max(0, Math.ceil((deadline - now) / 1000))
  return (
    <strong className={'ps-clock' + (seconds <= 60 ? ' ps-end' : '')} role="timer">
      <Clock />
      {[Math.floor(seconds / 60), seconds % 60].map((n) => String(n).padStart(2, '0')).join(':')}
    </strong>
  )
}

export default function PaperStudio({ p, kind, children, changePractice }: Props) {
  const [route, setRoute] = useState(location.hash)
  const [filter, choose] = useState(''),
    [source, pick] = useState(''),
    [status, show] = useState(''),
    [query, search] = useState('')
  const [division, setDivision] = useState('')
  const [skill, setSkill] = useState('')
  const [logTab, selectTab] = useState('全部')
  const files = useFiles(p.userKey)
  useEffect(() => {
    const change = () => setRoute(location.hash)
    window.addEventListener('hashchange', change)
    return () => window.removeEventListener('hashchange', change)
  }, [])
  const [, view, item, mode] = route.split('/')
  const tab = view === 'papers' || view === 'history' || view === 'daily' ? view : ''
  const go = (path: string) => {
    location.hash = kind + (path ? '/' + path : '')
  }
  const open = (a: PaperAttempt) => go('papers/try-' + a.id)
  const setup = (paper: Paper) => go('papers/start-' + paper.id)
  const catalog = papers.filter((paper) => paper.kind === kind)
  const findPaper = (id: string) =>
    catalog.find((item) => item.id === id) || originals.find((x) => x.kind === kind && x.id === id)
  const records = attemptsOf(p.data).filter((a) => findPaper(a.paperId))
  const attempt = records.find((a) => item === 'try-' + a.id)
  const raw = attempt
    ? findPaper(attempt.paperId)
    : item?.startsWith('start-')
      ? findPaper(item.slice(6))
      : undefined
  const [sound, setSound] = useState('')
  useEffect(() => setSound(''), [item])
  const chosen = useMemo(() => (attempt && raw ? attemptPaper(raw, attempt) : raw), [raw, attempt?.id])
  const current = (paper: Paper) =>
    records.find((a) => !a.retry && !a.examId && !a.section && a.paperId === paper.id && !a.done)
  const favorite = (paper: Paper) => !!p.data[favKey(paper.id)]
  const action = (paper: Paper) => {
    const pending = current(paper)
    if (pending) open(pending)
    else setup(paper)
  }
  const history = (paper: Paper) =>
    records.filter((a) => !a.retry && !a.examId && !a.section && a.paperId === paper.id && !!a.done)
  const book = isBook(item) ? item : ''
  const classified = !!indexedBook(book) && kind === 'reading'
  const modes = [
    { slug: '', name: '整套练习' },
    { slug: 'passages', name: '分篇练习' },
    { slug: 'skills', name: '题型专项' },
  ]
  const active = modes.find((m) => mode === m.slug) || modes[0]
  const byBook = catalog.filter((paper) => paper.doc === book)
  const inDivision = (paper: Paper) => !division || (division === 'G') === isGeneral(paper)
  const drills = byBook.filter((paper) => paper.group === '题型专项' && inDivision(paper))
  const skillList = [...new Set(drills.flatMap((paper) => paper.skills || []))]
  const visible = catalog.filter((paper) => {
    if (book && paper.doc !== book) return false
    if (classified)
      return (
        paper.group === active.name &&
        inDivision(paper) &&
        (active.slug !== 'skills' || !skill || !!paper.skills?.includes(skill))
      )
    return !paper.keyId || paper.id === paper.keyId
  })
  const collection = visible.filter((paper) => {
    if (!classified && filter && paper.group !== filter) return false
    if (!book && source && paper.source !== source) return false
    if (
      status === '未开始' &&
      records.some((a) => !a.retry && !a.examId && !a.section && a.paperId === paper.id)
    )
      return false
    if (status === '进行中' && !current(paper)) return false
    if (status === '已完成' && !history(paper).length) return false
    if (status === '已收藏' && !favorite(paper)) return false
    return [
      paper.title,
      paper.topic,
      paper.group,
      paper.source,
      docs[paper.doc].title,
      ...(paper.skills || []),
    ]
      .join(' ')
      .toLowerCase()
      .includes(query.trim().toLowerCase())
  })
  const local = collection.filter((paper) => isBook(paper.doc))
  const free = collection.filter((paper) => paper.source !== '剑桥套题')
  const books = collection.filter((paper) => paper.source === '剑桥套题' && !isBook(paper.doc))
  const items = book
    ? [book, book + 'key']
    : [
        ...new Set(catalog.filter((item) => item.source !== '剑桥套题').flatMap(materials)),
        ...localBooks.flatMap((id) => [id, id + 'key']),
      ]
  function clear() {
    choose('')
    pick('')
    show('')
    search('')
    setDivision('')
    setSkill('')
  }
  function backTo(paper: Paper) {
    if (unitFor(paper.id) || attempt?.daily) return go('')
    const sub = paper.group === '分篇练习' ? '/passages' : paper.group === '题型专项' ? '/skills' : ''
    go(isBook(paper.doc) ? 'papers/' + paper.doc + sub : 'papers')
  }
  function start(paper: Paper, mode: PaperAttempt['mode']) {
    const pending = current(paper)
    if (pending) return open(pending)
    const started = Date.now()
    const attempt: PaperAttempt = {
      id: uid(),
      paperId: paper.id,
      questionIds: idsFor(paper).length ? idsFor(paper) : undefined,
      started,
      values: {},
      mode,
      deadline: mode === 'timed' && paper.minutes ? started + paper.minutes * 60000 : undefined,
    }
    p.save({ [attemptKey(attempt.id)]: attempt })
    open(attempt)
  }
  function card(paper: Paper) {
    const pending = current(paper),
      last = history(paper)[0]
    return (
      <article key={paper.id} className="ps-card">
        <div className="pr-row">
          <span className="ps-labels">
            <span className={'ps-label ' + paper.doc}>{paper.source}</span>
            {paper.group}
          </span>
          <Fav p={p} paper={paper} />
        </div>
        <h3>{paper.title}</h3>
        <p>{meta(paper)}</p>
        {paper.skills && paper.group !== '题型专项' && (
          <div className="ps-tags">
            {paper.skills.map((label) => (
              <span key={label}>{label}</span>
            ))}
          </div>
        )}
        {paper.questionIds && !paper.minutes && paper.questionIds.length < 40 && (
          <small className="ps-missing">扫描缺页 · 仅计可作答题目</small>
        )}
        <div className="pr-row ps-foot">
          {last ? (
            <button className="ps-flat" onClick={() => open(last)}>
              <History />
              {result(last)}
            </button>
          ) : (
            <small>
              {pending
                ? '已保存进度'
                : materials(paper).every((id) => files.includes(id))
                  ? paper.kind === 'listening' && !paper.audioUrl
                    ? '题册已导入 · 录音自备'
                    : 'PDF 已导入'
                  : paper.doc === 'wsample'
                    ? '含考官点评'
                    : docs[paper.doc].pages && docs[paper.doc].url
                      ? paper.audioUrl
                        ? '含官方录音'
                        : '免费官方资料'
                      : '需自备教材'}
            </small>
          )}
          <button className={'pr-small ' + (pending ? 'pr-primary' : '')} onClick={() => action(paper)}>
            {pending ? '继续作答' : last ? '再练一次' : '开始练习'} <ChevronRight />
          </button>
        </div>
      </article>
    )
  }
  function restart(a: PaperAttempt, paper: Paper) {
    if (a.section) return go('daily/start-' + paper.id + '/p' + a.section)
    const u = unitFor(paper.id)
    if (u) {
      let at = 1
      const group = u.groups.findIndex((g) => {
        const matches = a.questionIds?.[0] === at && a.questionIds.length === g.qs.length
        at += g.qs.length
        return matches
      })
      return go('daily/start-' + paper.id + (group >= 0 && u.groups.length > 1 ? '/g' + group : ''))
    }
    action(paper)
  }
  function entry(a: PaperAttempt) {
    const paper = findPaper(a.paperId)!
    const errors = a.wrong || []
    return (
      <article className="ps-entry" key={a.id}>
        <div>
          <small>
            {when(a.done || a.started)} ·{' '}
            {a.retry ? '错题重练' : a.examId ? '连续模考' : a.mode === 'timed' ? '限时' : '自由练习'} ·{' '}
            {result(a)}
          </small>
          <h3>
            {a.section ? '分节练习 · Part ' + a.section : paper.group} · {paper.title}
          </h3>
          {!!errors.length && <p>错题 {errors.map((n) => 'Q' + n).join('、')}</p>}
        </div>
        <div className="pr-actions">
          {a.retry ? (
            <a href="#notes/wrong">错题本</a>
          ) : (
            a.done && (
              <button className="pr-small" onClick={() => restart(a, paper)}>
                {current(paper) ? '继续新一轮' : '再练一次'}
              </button>
            )
          )}
          <button className="pr-small pr-primary" onClick={() => open(a)}>
            {a.done ? '查看复盘' : '继续作答'}
            <ChevronRight />
          </button>
        </div>
      </article>
    )
  }
  function session(paper: Paper, a: PaperAttempt) {
    const props: PaperProps = {
      paper,
      p,
      attempt: a,
      initialQuestion: mode?.startsWith('q') ? Number(mode.slice(1)) : undefined,
      history: history(paper).filter((other) => other.id !== a.id && other.started < a.started),
      patch: (values, results) => changePractice((data) => updateAttempt(data, a.id, values, results)),
      finish: (values = {}, results) =>
        changePractice((data) => updateAttempt(data, a.id, values, results, true)),
    }
    return (
      <div className="ps-stack" key={a.id}>
        <div className={'pr-row ps-session' + (unitFor(paper.id) ? ' dh-head' : '')}>
          <div className="pr-actions">
            <button className="ps-flat" onClick={() => backTo(paper)}>
              <ArrowLeft />
              题库
            </button>
            <b>
              {paper.group} · {paper.title}
            </b>
            {!unitFor(paper.id) && <Fav p={p} paper={paper} />}
          </div>
          <div className="pr-actions">
            {a.done ? (
              <>
                <small>
                  {a.deadline === a.done ? '时间到，已交卷' : '已提交'} · {result(a)}
                </small>
                {a.retry ? (
                  <a href="#notes/wrong">返回错题本</a>
                ) : (
                  <button className="pr-small" onClick={() => restart(a, paper)}>
                    {current(paper) ? '继续新一轮' : '再练一次'}
                  </button>
                )}
              </>
            ) : a.deadline ? (
              unitFor(paper.id) ? (
                <small>离开后继续计时</small>
              ) : (
                <Countdown deadline={a.deadline} />
              )
            ) : (
              <small>自动保存</small>
            )}
          </div>
        </div>
        {unitFor(paper.id) ? (
          <DailySession
            {...props}
            timer={!a.done && a.deadline ? <Countdown deadline={a.deadline} /> : null}
          />
        ) : kind === 'reading' || kind === 'listening' ? (
          <PaperReading {...props} />
        ) : (
          <PaperOral {...props} />
        )}
      </div>
    )
  }
  function prepare(paper: Paper) {
    const pending = current(paper)
    const docsNeeded = materials(paper)
    const warning = indexedBook(paper.doc)?.warning(paper)
    const ready = docsNeeded.every((id) => files.includes(id))
    return (
      <div className="ps-stack" key={paper.id}>
        <div className="pr-row">
          <button className="ps-flat" onClick={() => backTo(paper)}>
            <ArrowLeft />
            返回题库
          </button>
          <Fav p={p} paper={paper} />
        </div>
        <div className="ps-summary">
          <span className="ps-labels">
            <span className={'ps-label ' + paper.doc}>{paper.source}</span>
            {paper.group}
          </span>
          <h2>{paper.title}</h2>
          <p>
            {meta(paper)}
            {paper.pages &&
              ' · PDF 第 ' +
                paper.pages[0] +
                (paper.pages.length > 1 ? '–' + paper.pages.at(-1) : '') +
                ' 页'}
          </p>
        </div>
        {warning && <p className="ps-alert">{warning}</p>}
        {paper.kind === 'listening' && (
          <p className="ps-info">
            {paper.doc === 'lfull'
              ? '这份大字版官方样卷共 40 题，录音约 46 分钟，每节播放两遍。适合精听，标准考试每节只播放一次。'
              : paper.doc === 'lsample'
                ? '本题配有官方录音，交卷后可以回听、对照原文。'
                : '教材 PDF 不含录音。请先导入本套配套音频并试听，再开始限时练习。'}
          </p>
        )}
        <Materials owner={p.userKey} items={docsNeeded} files={files} expand />
        {!pending && kind === 'listening' && (
          <SoundCheck
            showParts={isBook(paper.doc)}
            key={paper.id}
            owner={p.userKey}
            paper={paper}
            onReady={(v: boolean) => setSound(v ? paper.id : '')}
          />
        )}
        <div className="pr-row ps-start">
          <div>
            <h3>{pending ? '已有未完成的作答' : ready ? 'PDF 已导入' : '还没有导入全部资料'}</h3>
            {!ready && (
              <p>
                可先导入，或对照手里的原题直接作答。
                {kind === 'reading' || kind === 'listening' ? '也可在交卷后粘贴答案判分。' : ''}
              </p>
            )}
            {!!paper.minutes && <small>限时模式离开页面仍计时，到时自动交卷。</small>}
          </div>
          {pending ? (
            <button className="pr-primary" onClick={() => open(pending)}>
              继续作答
            </button>
          ) : (
            <div className="pr-actions">
              <button className={paper.minutes ? '' : 'pr-primary'} onClick={() => start(paper, 'study')}>
                {kind === 'speaking' ? '开始口语练习' : '自由练习'}
              </button>
              {paper.minutes && (
                <button
                  className="pr-primary"
                  disabled={kind === 'listening' && sound !== paper.id}
                  onClick={() => start(paper, 'timed')}
                >
                  <Clock />
                  限时 {paper.minutes} 分钟
                </button>
              )}
            </div>
          )}
        </div>
        {history(paper).length > 0 && (
          <>
            <h3>同题记录</h3>
            {history(paper).map(entry)}
          </>
        )}
      </div>
    )
  }
  function library() {
    const pending = records.find((a) => !a.done && (!book || findPaper(a.paperId)?.doc === book))
    const pool = free.length ? free : local.length ? local : books
    return (
      <div className="ps-stack">
        <div className="pr-row">
          <div>
            <h2>{book ? '剑桥雅思 ' + book.slice(1) : '真题与官方样题'}</h2>
            <p>
              {classified
                ? '学术类 4 套，培训类 2 套。可按篇章或题型练习，缺页题目不计分。'
                : book && kind === 'listening'
                  ? '录音需另行导入，听力原文可在交卷后查看。'
                  : book
                    ? '按试卷选择练习，作答进度会自动保存。'
                    : tips[kind]}
            </p>
          </div>
          <a href="#materials">
            <FolderOpen /> 资料中心
          </a>
          {kind === 'speaking' && (
            <button
              disabled={!pool.length}
              onClick={() => action(pool[Math.floor(Math.random() * pool.length)])}
            >
              <Shuffle />
              随机抽题
            </button>
          )}
        </div>
        <div className="pr-row ps-shelf">
          <div className="pr-tabs">
            {['', ...localBooks].map((id) => (
              <button
                key={id}
                aria-pressed={id === book}
                className={id === book ? 'selected' : ''}
                onClick={() => {
                  clear()
                  go(id ? 'papers/' + id : 'papers')
                }}
              >
                {id ? '剑桥 ' + id.slice(1) : '全部题库'}
                {id && files.includes(id) && files.includes(id + 'key') && (
                  <Check className="ps-green" aria-label="已导入" />
                )}
              </button>
            ))}
          </div>
          {kind === 'listening' && (
            <a
              href="https://takeielts.britishcouncil.org/prepare/ielts-free-practice-mock-tests/academic/listening"
              target="_blank"
              rel="noopener noreferrer"
            >
              British Council 机考练习 <ExternalLink />
            </a>
          )}
        </div>
        <Materials key={book} owner={p.userKey} files={files} items={items} />
        {pending && (
          <div className="ps-resume">
            <Clock />
            上次练到 {findPaper(pending.paperId)!.title}
            <button className="ps-flat" onClick={() => open(pending)}>
              继续作答 <ChevronRight />
            </button>
          </div>
        )}
        {classified && (
          <div className="ps-modes" aria-label="阅读分类">
            {modes.map(({ slug, name }) => (
              <button
                key={name}
                aria-pressed={active.slug === slug}
                onClick={() => {
                  setSkill('')
                  search('')
                  show('')
                  go('papers/' + book + (slug ? '/' + slug : ''))
                }}
              >
                {name}
                <span>{byBook.filter((p) => p.group === name && inDivision(p)).length}</span>
              </button>
            ))}
          </div>
        )}
        <div className="ps-filter">
          <input
            type="search"
            placeholder="搜索主题或题型"
            aria-label="搜索真题"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          {classified ? (
            <>
              <select
                aria-label="考试类别"
                value={division}
                onChange={(e) => {
                  setDivision(e.target.value)
                  setSkill('')
                }}
              >
                <option value="">全部类别</option>
                <option value="A">学术类 A</option>
                <option value="G">培训类 G</option>
              </select>
              {active.slug === 'skills' && (
                <select aria-label="阅读题型" value={skill} onChange={(e) => setSkill(e.target.value)}>
                  <option value="">全部题型</option>
                  {skillList.map((type) => (
                    <option key={type} value={type}>
                      {type} · {drills.filter((d) => d.skills?.includes(type)).length} 组
                    </option>
                  ))}
                </select>
              )}
            </>
          ) : (
            <select value={filter} aria-label="题型" onChange={(e) => choose(e.target.value)}>
              <option value="">全部题型</option>
              {[...new Set(visible.map((p) => p.group))].sort().map((group) => (
                <option key={group}>{group}</option>
              ))}
            </select>
          )}
          <select
            style={book ? { display: 'none' } : undefined}
            value={source}
            aria-label="来源"
            onChange={(e) => pick(e.target.value)}
          >
            <option value="">全部来源</option>
            {[...new Set(catalog.map((p) => p.source))].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <select value={status} aria-label="练习状态" onChange={(e) => show(e.target.value)}>
            <option value="">全部状态</option>
            {['未开始', '进行中', '已完成', '已收藏'].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
        {free.length > 0 && <div className="ps-grid">{free.map(card)}</div>}
        {localBooks.map((id) => {
          const section = local.filter((p) => p.doc === id)
          if (!section.length) return null
          const count = section.reduce((n, p) => n + (p.questionIds?.length || 0), 0)
          return (
            <section key={id} className="ps-stack">
              <div className="pr-row">
                <h3>
                  {classified
                    ? skill && active.slug === 'skills'
                      ? skill
                      : active.name
                    : '剑桥雅思 ' + id.slice(1)}
                </h3>
                {indexedBook(id) && kind === 'reading' && !book ? (
                  <button
                    className="ps-flat"
                    onClick={() => {
                      clear()
                      go('papers/' + id + '/passages')
                    }}
                  >
                    分篇与题型专项 <ChevronRight />
                  </button>
                ) : (
                  <small>
                    {classified
                      ? section.length + ' 项 · ' + count + ' 题'
                      : kind === 'listening'
                        ? '录音需自备'
                        : kind === 'speaking'
                          ? '按 Part 练习'
                          : '学术类与培训类'}
                  </small>
                )}
              </div>
              <div className="ps-grid">{section.map(card)}</div>
            </section>
          )
        })}
        {books.length > 0 && (
          <details className="ps-books" open={free.length === 0} key={free.length ? 'extra' : 'main'}>
            <summary>
              自备教材 · 剑桥雅思 20 / 21 <small>{books.length} 项</small>
            </summary>
            <p>可使用自己的纸质书或导入已有的 PDF，按书中题号作答。本站不提供教材文件。</p>
            <div className="ps-grid">{books.map(card)}</div>
          </details>
        )}
        {!free.length && !books.length && !local.length && (
          <p className="ps-empty">
            没有匹配的练习。
            <button className="ps-flat" onClick={clear}>
              清空筛选
            </button>
          </p>
        )}
      </div>
    )
  }
  function activity() {
    const currentTab = item === 'wrong' ? '错题' : logTab
    const tabs = [
      '全部',
      '进行中',
      '已完成',
      ...(kind === 'reading' || kind === 'listening' ? ['待核对', '错题'] : []),
      '收藏',
    ]
    const rows = records.filter((a) =>
      currentTab === '待核对'
        ? ['待核对', '部分核对'].includes(statusOf(a))
        : currentTab === '错题'
          ? a.wrong?.length
          : currentTab === '进行中'
            ? !a.done
            : currentTab === '已完成'
              ? a.done
              : true
    )
    const saved = catalog.filter(favorite)
    return (
      <div className="ps-stack">
        <div className="pr-tabs">
          {tabs.map((t) => (
            <button
              className={t === currentTab ? 'selected' : ''}
              key={t}
              onClick={() => {
                selectTab(t)
                if (item) go('history')
              }}
            >
              {t}
            </button>
          ))}
        </div>
        {currentTab === '收藏' ? (
          saved.length ? (
            <div className="ps-grid">{saved.map(card)}</div>
          ) : (
            <p className="ps-empty">点题目右上角的书签，在这里查看收藏。</p>
          )
        ) : rows.length ? (
          rows.map(entry)
        ) : (
          <p className="ps-empty">
            这里还没有{currentTab === '错题' ? '错题' : '练习记录'}。
            <button className="ps-flat" onClick={() => go('papers')}>
              去选题 <ChevronRight />
            </button>
          </p>
        )}
      </div>
    )
  }
  return (
    <>
      <nav className="ps-nav" aria-label="训练方式">
        <button
          aria-current={
            !tab || tab === 'daily' || attempt?.daily || unitFor(attempt?.paperId || '') ? 'page' : undefined
          }
          onClick={() => go('')}
        >
          <BookOpen />
          日常训练
        </button>
        <button
          aria-current={
            tab === 'papers' && !attempt?.daily && !unitFor(attempt?.paperId || '') ? 'page' : undefined
          }
          onClick={() => go('papers')}
        >
          <Layers />
          真题训练
        </button>
        <button aria-current={tab === 'history' ? 'page' : undefined} onClick={() => go('history')}>
          <History />
          我的练习
        </button>
      </nav>
      {!tab ? (
        children
      ) : tab === 'history' ? (
        activity()
      ) : chosen ? (
        attempt ? (
          session(chosen, attempt)
        ) : unitFor(chosen.id) || (view === 'daily' && isBook(chosen.doc) && chosen.kind === 'listening') ? (
          <DailySetup key={item + mode} p={p} paper={chosen} mode={mode} />
        ) : (
          prepare(chosen)
        )
      ) : (
        library()
      )}
    </>
  )
}
