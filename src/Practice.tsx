import { useState, useEffect, useRef, useMemo } from 'react'
import {
  BookMarked,
  BookOpen,
  Headphones,
  PenLine,
  Timer,
  NotebookPen,
  Mic,
  Play,
  Volume2,
  Plus,
  Bookmark,
  ChevronRight,
  ArrowLeft,
  Square,
  Trash2,
  Check,
  RotateCcw,
  ExternalLink,
  X,
} from 'lucide-react'
import {
  reading,
  listening,
  speaking,
  essays,
  moreLessons,
  translations,
  type Lesson,
  type Question,
} from './lessons'
import './practice.css'
import PaperStudio from './PaperStudio'
import type { PracticeData } from './papers'

type Page = 'reading' | 'listening' | 'speaking' | 'writing' | 'mock' | 'notes'
type Props = {
  page: Page
  changePractice: (make: (data: PracticeData) => PracticeData) => void
  data: Record<string, any>
  save: (patch: Record<string, any>) => void
  addWord: (word: string, example?: string, source?: string) => void
  notify: (message: string) => void
  userKey: string
  accent?: string
}
type Entry = {
  at: number
  title: string
  score?: number
  total?: number
  kind: string
  answers?: Record<string, string>
  lessons?: string[]
  reasons?: Record<string, string>
  filter?: string
  review?: string[]
  reflection?: string
  confidence?: string[]
  elapsed?: number
}
type Note = { at: number; type: string; source: string; text: string; comment: string }
const pages = {
  reading: [BookOpen, '阅读训练', '先读文章，再答题。提交后逐题查看依据，整理同义替换。'],
  listening: [Headphones, '听力训练', '从听懂大意开始，再带着问题听细节，最后逐句听写、跟读。'],
  speaking: [Mic, '口语训练', '用自己的话作答，回听录音，选一个细节再练一次。'],
  writing: [PenLine, '写作训练', '按题目限时练习，保存每一稿，对照修改前后的表达。'],
  mock: [Timer, '限时小测', '用原创短练习检查阶段表现。练习分数不换算为雅思成绩。'],
  notes: [NotebookPen, '我的积累', '回到原来的语境，整理有用的表达和容易出错的题目。'],
} as const
const all = [...reading, ...listening]
const kinds = ['短语搭配', '长难句', '同义替换', '写作素材', '口语素材']
const reasons = ['生词', '定位困难', '同义替换', '理解偏差', '判断题混淆', '听辨困难', '拼写', '时间不足']
const stamp = (at: number) =>
  new Date(at).toLocaleString('zh-CN', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
const format = (s: number) => [Math.floor(s / 60), s % 60].map((v) => String(v).padStart(2, '0')).join(':')
const norm = (s = '') =>
  s
    .trim()
    .toLowerCase()
    .replace(/[\u2019']/g, '')
    .replace(/(\d)\.(\d\d)$/, '$1:$2')
    .replace(/[.,?!]/g, '')
    .replace(/\s+/g, ' ')
const right = (value: string | undefined, q: Question) => {
  const a = norm(value)
  if (q.answer === '6:15') return /^(?:0?6|18):?15(?:\s*pm)?$/.test(a) || a === 'six fifteen'
  if (q.answer === '45') return ['45', '£45', 'forty-five', 'forty five'].includes(a)
  return a === norm(q.answer)
}
const letter = (n: number) => String.fromCharCode(65 + n)
const isL = (lesson: Lesson) => lesson.id.startsWith('l')
const noteButton = (onClick: () => void, label = '收藏') => (
  <button type="button" className="pr-small" onClick={onClick}>
    <Bookmark />
    {label}
  </button>
)
const logsOf = (p: Props): Entry[] => p.data.logs || []
function addLog(p: Props, entry: Entry, extra = {}) {
  p.save({ ...extra, logs: [entry, ...logsOf(p)] })
}
type NoteForm = Omit<Note, 'at'> & { replace?: number }
const removed = (p: Props): number[] => (Array.isArray(p.data.removedNotes) ? p.data.removedNotes : [])
function withoutNote(p: Props, at: number) {
  return {
    removedNotes: Array.from(new Set([...removed(p), at])),
    notes: (p.data.notes || []).filter((item: Note) => item.at !== at),
  }
}
type Context = Props & {
  editNote: (n: Note) => void
  collect: (text: string, source: string, type?: string, comment?: string) => void
}
function NoteEdit({ initial, close, p }: { initial: NoteForm; close: () => void; p: Props }) {
  const [form, set] = useState(initial)
  const dialog = useRef<HTMLDialogElement>(null)
  function save() {
    const { replace, ...values } = form
    const previous = replace ? withoutNote(p, replace) : { notes: p.data.notes || [] }
    p.save({
      ...previous,
      notes: [{ ...values, text: values.text.trim(), at: Date.now() }, ...previous.notes],
    })
    p.notify(replace ? '已更新笔记' : '已加入我的积累')
    close()
  }
  useEffect(() => {
    const el = dialog.current
    el?.showModal()
    return () => el?.close()
  }, [])
  return (
    <dialog className="pr-overlay" ref={dialog} aria-label="加入我的积累" onCancel={close} onClick={close}>
      <section className="pr-panel pr-noteform" onClick={(e) => e.stopPropagation()}>
        <div className="pr-row">
          <h3>{form.replace ? '编辑笔记' : '加入我的积累'}</h3>
          <button aria-label="关闭" onClick={close}>
            <X />
          </button>
        </div>
        <select aria-label="分类" value={form.type} onChange={(e) => set({ ...form, type: e.target.value })}>
          {kinds.map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        <textarea
          autoFocus
          placeholder="输入要摘录的内容"
          value={form.text}
          onChange={(e) => set({ ...form, text: e.target.value })}
        />
        <input
          placeholder="来源（选填）"
          value={form.source}
          onChange={(e) => set({ ...form, source: e.target.value })}
        />
        <textarea
          placeholder="中文意思或自己的理解（选填）"
          value={form.comment}
          onChange={(e) => set({ ...form, comment: e.target.value })}
        />
        <button disabled={!form.text.trim()} className="pr-primary" onClick={save}>
          保存笔记
        </button>
      </section>
    </dialog>
  )
}
export default function Practice(p: Props) {
  const [Icon, title, desc] = pages[p.page]
  const [form, set] = useState<NoteForm>()
  const ctx: Context = {
    ...p,
    editNote: ({ at, ...note }) => set({ ...note, replace: at }),
    collect: (text, source, type = kinds[0], comment = '') => set({ text, type, source, comment }),
  }
  return (
    <div className="pr-root" key={p.page}>
      <div className="pr-header">
        <span className="pr-icon">
          <Icon />
        </span>
        <div>
          <h1>{title}</h1>
          <p>{desc}</p>
        </div>
      </div>
      {p.page === 'notes' ? (
        <Notes {...ctx} />
      ) : p.page === 'mock' ? (
        <PracticeList {...ctx} />
      ) : (
        <PaperStudio p={ctx} kind={p.page} changePractice={p.changePractice}>
          {p.page === 'speaking' ? (
            <Speaking {...ctx} />
          ) : p.page === 'writing' ? (
            <Writing {...ctx} />
          ) : (
            <PracticeList {...ctx} />
          )}
        </PaperStudio>
      )}
      {form && <NoteEdit initial={form} p={p} close={() => set(undefined)} />}
    </div>
  )
}
// First releases contained five questions in reading set 4. Earlier attempts
// must not gain unseen errors when the two visual questions are introduced.
const olderSet = (e: Entry | undefined, l: Lesson, i: number) =>
  !!e && !e.filter && l.id === 'r4' && i >= 5 && e.total === (e.lessons?.length === 2 ? 9 : 5)
function PracticeList(p: Context) {
  const mock = p.page === 'mock',
    read = p.page === 'reading',
    list = read ? reading : listening
  const [filter, setFilter] = useState('')
  const [session, start] = useState<{ sets: Lesson[]; entry?: Entry; filter?: string }>()
  const [combo, setCombo] = useState('读听综合')
  const [index, idx] = useState(0)
  const selected =
    combo === '读听综合'
      ? [listening[index], reading[index]]
      : [combo === '阅读' ? reading[index] : listening[index]]
  const logs = logsOf(p).filter((e) => e.kind === p.page && e.lessons)
  const byReason = logs
    .filter((e) => e.at > Date.now() - 7 * 86400000)
    .flatMap((e) => Object.values(e.reasons || {}))
    .filter(Boolean)
  const [more, showMore] = useState(false)
  const byType = new Map<string, { total: number; score: number }>()
  for (const e of logs) {
    if (e.at < Date.now() - 7 * 86400000) continue
    for (const l of all.filter((l) => e.lessons?.includes(l.id)))
      l.qs.forEach((q, i) => {
        if (olderSet(e, l, i) || (e.filter && e.filter !== q.type)) return
        const row = byType.get(q.type) || { total: 0, score: 0 }
        row.total++
        if (right(e.answers?.[l.id + '-' + i], q)) row.score++
        byType.set(q.type, row)
      })
  }
  if (session) return <Quiz {...p} {...session} leave={() => start(undefined)} />
  return (
    <>
      {p.page === 'listening' && <LocalAudio notify={p.notify} />}
      {mock ? (
        <section className="pr-panel">
          <h2>选择模拟练习</h2>
          <div className="pr-row">
            <div className="pr-tabs">
              {['读听综合', '阅读', '听力'].map((k) => (
                <button key={k} className={k === combo ? 'selected' : ''} onClick={() => setCombo(k)}>
                  {k}
                </button>
              ))}
            </div>
            <select aria-label="练习组" value={index} onChange={(e) => idx(+e.target.value)}>
              {reading.map((_, i) => (
                <option key={i} value={i}>
                  第 {i + 1} 组
                </option>
              ))}
            </select>
          </div>
          {selected.map((l) => (
            <div className="pr-list" key={l.id}>
              {isL(l) ? <Headphones /> : <BookOpen />}
              <b>{l.title}</b>
              <span>{l.qs.length} 题</span>
            </div>
          ))}
          <p>
            从专项练习抽取题目。听力只播放一次，交卷后可查看解析。离开练习会结束本次计时并放弃未交卷的答案。
          </p>
          <button className="pr-primary" onClick={() => start({ sets: selected })}>
            <Timer />
            开始小测 · {duration(selected) / 60} 分钟
          </button>
        </section>
      ) : (
        <>
          <div className="pr-row">
            <h2>专项练习</h2>
            {read ? (
              <select aria-label="题型筛选" value={filter} onChange={(e) => setFilter(e.target.value)}>
                <option value="">全部题型</option>
                {[...new Set(list.flatMap((l) => l.qs.map((q) => q.type)))].map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            ) : (
              <small>英文合成语音 · 四个场景</small>
            )}
          </div>
          <div className="pr-grid">
            {list.map((l, i) => {
              const count = l.qs.filter((q) => !filter || q.type === filter).length
              const last = logs.find((log) => log.lessons?.[0] === l.id && (log.filter || '') === filter)
              return (
                count > 0 && (
                  <button className="pr-lesson" key={l.id} onClick={() => start({ sets: [l], filter })}>
                    <span className="pr-row">
                      <span className="pr-tag">{l.topic}</span>
                      <small>{last ? '上次 ' + last.score + ' / ' + last.total : '练习 0' + (i + 1)}</small>
                    </span>
                    <strong>{l.title}</strong>
                    <span className="pr-row">
                      <span>
                        {filter || l.focus}　{count} 题
                      </span>
                      <span className="pr-arrow">
                        <ChevronRight />
                      </span>
                    </span>
                  </button>
                )
              )
            })}
          </div>
          <div className="pr-row">
            <small>站内内容为原创短练习，题材与数据均为模拟。</small>
            <a
              target="_blank"
              rel="noreferrer"
              href="https://ielts.org/take-a-test/preparation-resources/sample-test-questions/academic-test"
            >
              更多官方样题 <ExternalLink />
            </a>
          </div>
        </>
      )}
      {!mock && <Daily {...p} />}
      {byType.size > 0 && (
        <section className="pr-panel">
          <h3>近七天的答题表现</h3>
          <div className="pr-actions">
            {[...byType].map(([type, row]) => (
              <span className="pr-tag" key={type}>
                {type} · {row.score} / {row.total} 题
              </span>
            ))}
          </div>
          {byReason.length > 0 && <small>已标记的错因</small>}
          {!!byReason.length && (
            <div className="pr-actions">
              {[...new Set(byReason)].map((reason) => (
                <span className="pr-tag" key={reason}>
                  {reason} · {byReason.filter((r) => r === reason).length}
                </span>
              ))}
            </div>
          )}
        </section>
      )}
      {logs.length > 0 && (
        <section className="pr-panel">
          <h3>历史练习</h3>
          {logs.slice(0, more ? undefined : 5).map((log) => (
            <button
              key={log.at}
              className="pr-history"
              onClick={() =>
                start({
                  sets: log
                    .lessons!.map((id) => all.find((l) => l.id === id))
                    .filter((l): l is Lesson => !!l),
                  entry: log,
                  filter: log.filter,
                })
              }
            >
              <span>
                {log.title} <small>{stamp(log.at)}</small>
              </span>
              <b>
                {log.score} / {log.total} <ChevronRight />
              </b>
            </button>
          ))}
          {logs.length > 5 && <button onClick={() => showMore(!more)}>{more ? '收起' : '显示全部'}</button>}
        </section>
      )}
    </>
  )
}
const duration = (ls: Lesson[]) => ls.reduce((sum, l) => sum + (isL(l) ? 180 : 300), 0)
function TimerBar({ seconds, done }: { seconds: number; done: () => void }) {
  const [left, tick] = useState(seconds)
  const action = useRef(done)
  action.current = done
  useEffect(() => {
    const until = Date.now() + 1000 * seconds
    const id = setInterval(() => {
      const t = Math.max(0, Math.ceil((until - Date.now()) / 1000))
      tick(t)
      if (!t) {
        clearInterval(id)
        action.current()
      }
    }, 300)
    return () => clearInterval(id)
  }, [seconds])
  return (
    <b className="pr-time">
      <Timer />
      {format(left)}
    </b>
  )
}
function Quiz(p: Context & { sets: Lesson[]; entry?: Entry; leave: () => void; filter?: string }) {
  const { sets, entry, leave, filter } = p
  const mock = p.page === 'mock'
  const [answers, fill] = useState<Record<string, string>>(entry?.answers || {})
  const [result, finish] = useState(entry)
  const [visible, show] = useState(mock || !!entry || !isL(sets[0]))
  const [text, reveal] = useState(!!entry)
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])
  const [pass, take2] = useState(0)
  const [gist, writeGist] = useState('')
  const since = useRef(Date.now())
  const [picked, pick] = useState<{ word: string; line: string; lesson: Lesson }>()
  const sheet = sets.flatMap((l) =>
    l.qs
      .map((q, i) => ({ l, q, key: l.id + '-' + i }))
      .filter((t, i) => !olderSet(result, l, i) && (!filter || t.q.type === filter))
  )
  const answered = sheet.filter((it) => answers[it.key]?.trim()).length
  const title = sets.map((l) => l.title).join(' + ')
  const quiz = useRef<HTMLDivElement>(null)
  const submit = () => {
    const score = sheet.filter(({ q, key }) => right(answers[key], q)).length
    const log = {
      reflection: gist || undefined,
      at: Date.now(),
      kind: p.page,
      title,
      lessons: sets.map((l) => l.id),
      answers,
      total: sheet.length,
      score,
      filter,
      elapsed: Math.round((Date.now() - since.current) / 1000),
    }
    finish(log)
    show(true)
    reveal(true)
    addLog(p, log)
    window.scrollTo({ top: 0, behavior: 'smooth' })
    resetAudio()
  }
  const back = () => {
    if (result || (!mock && !answered) || confirm('离开将放弃未提交的练习，确定离开吗？')) leave()
  }
  return (
    <div
      ref={quiz}
      className="pr-quiz"
      onKeyDown={(e) => {
        if (result || e.key !== 'Enter' || e.nativeEvent.isComposing || !visible || !answered) return
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault()
          quiz.current?.querySelector<HTMLButtonElement>('.pr-bottom .pr-primary')?.click()
          return
        }
        if (!(e.target instanceof HTMLInputElement) || !e.target.closest('.pr-q')) return
        e.preventDefault()
        const next = e.target.closest('.pr-q')?.nextElementSibling
        const focus =
          next?.querySelector<HTMLElement>('input,button') ||
          quiz.current?.querySelector<HTMLElement>('.pr-bottom .pr-primary')
        focus?.focus()
      }}
    >
      <div className="pr-row pr-bottom">
        <button className="pr-small" onClick={back}>
          <ArrowLeft />
          返回练习
        </button>
        {result ? (
          <div className="pr-tag">
            答对 {result.score} / {result.total} 题　{format(result.elapsed || 0)}
          </div>
        ) : (
          <>
            {mock && <TimerBar seconds={duration(sets)} done={submit} />}
            {visible && (
              <div className="pr-actions">
                <small>
                  已答 {answered} / {sheet.length}
                </small>
                <button
                  className="pr-primary"
                  title="Ctrl / ⌘ + Enter"
                  disabled={!answered}
                  onClick={() => {
                    if (answered === sheet.length || confirm('还有未答题目，确定提交吗？')) submit()
                  }}
                >
                  提交答案 <Check />
                </button>
              </div>
            )}
          </>
        )}
      </div>
      {result && (
        <section className="pr-summary pr-row">
          <div>
            <h3>{result.score === sheet.length ? '全部答对' : '查看错因与依据'}</h3>
            <p>错题收录在「我的积累」中。{isL(sets[0]) ? '现在可以逐句复听与听写。' : ''}</p>
          </div>
          <button
            onClick={() => {
              finish(undefined)
              writeGist('')
              fill({})
              reveal(false)
              show(mock || !isL(sets[0]))
              take2((v) => v + 1)
              pick(undefined)
              since.current = Date.now()
            }}
          >
            <RotateCcw />
            重新练习
          </button>
        </section>
      )}
      {sets.map((l) => (
        <div key={l.id + pass} className="pr-split">
          <section className="pr-panel pr-material">
            <div className="pr-row">
              <span className="pr-tag">{l.topic}</span>
              {!isL(l) && <small>{l.lines.join(' ').split(' ').length} words</small>}
            </div>
            <h2 className="pr-en">{l.title}</h2>
            {isL(l) && <Player {...p} l={l} once={mock && !result} text={text} revealed={!!result} />}
            {isL(l) && result?.reflection && (
              <div className="pr-summary">
                <b>第一遍的理解</b>
                {result.reflection}
              </div>
            )}
            {isL(l) && !mock && !result && (
              <div className="pr-row">
                <button className="pr-primary" onClick={() => show(!visible)}>
                  {visible ? '隐藏题目' : '带题复听'}
                </button>
                <button
                  onClick={() => {
                    if (text) resetAudio()
                    reveal(!text)
                  }}
                >
                  {text ? '隐藏原文' : '查看原文与听写'}
                </button>
              </div>
            )}
            {(!isL(l) || text) && (
              <>
                {(!mock || result) && <small>选中英文单词或短语，可以加入个人词库。</small>}
                {picked?.lesson === l && (
                  <div className="pr-add">
                    <span>{picked.word}</span>
                    <button className="pr-small" onClick={() => p.addWord(picked.word, picked.line, l.title)}>
                      <Plus />
                      加入单词库
                    </button>
                  </div>
                )}
                {l.lines.map((line, i) => (
                  <div className="pr-passage" key={i}>
                    <div className="pr-row">
                      <span>{isL(l) ? '句 ' + (i + 1) : '段落 ' + letter(i)}</span>
                      {(!mock || !!result) && noteButton(() => p.collect(line, l.title, '长难句'), '摘录')}
                    </div>
                    <p lang="en" onMouseUp={selectWord} onTouchEnd={() => setTimeout(selectWord, 160)}>
                      {line}
                    </p>
                    {isL(l) && <Dictation line={line} idx={i} p={p} />}
                  </div>
                ))}
                {result && (
                  <div className="pr-passage">
                    <h3>同义替换</h3>
                    {l.pairs.map(([a, b]) => (
                      <div key={a} className="pr-row">
                        <span>
                          {a} → {b}
                        </span>
                        {noteButton(() => p.collect(a + ' → ' + b, l.title, '同义替换'))}
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </section>
          <section className="pr-panel">
            {!visible ? (
              <div className="pr-hint">
                <Headphones />
                <h3>第一遍，试着听懂大意</h3>
                <p>想一想场景、人物和谈话目的。准备好后，点击「带题复听」。</p>
                <textarea
                  aria-label="听力大意"
                  value={gist}
                  onChange={(e) => writeGist(e.target.value)}
                  placeholder="写下关键词，交卷后与原文对照"
                />
              </div>
            ) : (
              <>
                <h3>{result ? '答案与解析' : '根据材料作答'}</h3>
                {sheet.map(({ l: lesson, q, key }, i) => {
                  if (l !== lesson) return null
                  const ok = result && right(answers[key], q)
                  return (
                    <div key={key} className="pr-q">
                      <small>
                        {i + 1}　{q.type} {!q.choices && '· 一个英文单词或数字'}
                      </small>
                      <p lang="en">{q.stem}</p>
                      <VisualPrompt id={key} />
                      {result ? (
                        <div className={'pr-answer ' + (ok ? 'pr-ok' : '')}>
                          <b>{ok ? '正确' : '你的答案　' + (answers[key]?.trim() || '未作答')}</b>
                          {!ok && <b>参考答案　{q.answer}</b>}
                          <span>
                            {isL(l) ? '第 ' + q.line + ' 句' : '段落 ' + letter(q.line - 1)}　{q.why}
                          </span>
                          <details>
                            <summary>查看原文依据</summary>
                            <p lang="en">{l.lines[q.line - 1]}</p>
                          </details>
                          {!ok && (
                            <select
                              aria-label="记录错因"
                              value={result.reasons?.[key] || ''}
                              onChange={(e) => {
                                const updated = {
                                  ...result,
                                  reasons: { ...result.reasons, [key]: e.target.value },
                                }
                                finish(updated)
                                p.save({
                                  logs: logsOf(p).map((rec) => (rec.at === result.at ? updated : rec)),
                                })
                              }}
                            >
                              <option value="">记录错因</option>
                              {reasons.map((r) => (
                                <option key={r}>{r}</option>
                              ))}
                            </select>
                          )}
                        </div>
                      ) : (
                        <QuestionInput
                          q={q}
                          value={answers[key] || ''}
                          onChange={(v) => fill({ ...answers, [key]: v })}
                        />
                      )}
                    </div>
                  )
                })}
              </>
            )}
          </section>
        </div>
      ))}
      {result && (
        <button onClick={back}>
          <ArrowLeft />
          返回练习
        </button>
      )}
    </div>
  )
  function selectWord() {
    if (mock && !result) return
    const sel = window.getSelection()
    const word = sel?.toString().trim()
    if (!word || word.length > 80 || !/^[a-z][a-z’' -]*$/i.test(word)) return
    const line = sel?.anchorNode?.textContent || ''
    const lesson = sets.find((l) => l.lines.includes(line))
    if (lesson) {
      const sentence = line.split(/(?<=[.!?]) +/).find((s) => s.includes(word))
      pick({ word, line: sentence || line, lesson })
    }
  }
}
function QuestionInput({
  q,
  value,
  onChange,
}: {
  q: Question
  value: string
  onChange: (v: string) => void
}) {
  return q.choices ? (
    <div className="pr-choices" role="group" aria-label={q.stem}>
      {q.choices.map((a) => (
        <button
          key={a}
          aria-pressed={value === a}
          className={value === a ? 'selected' : ''}
          onClick={() => onChange(a)}
        >
          {a}
        </button>
      ))}
    </div>
  ) : (
    <input
      lang="en"
      aria-label={q.stem}
      placeholder="输入答案"
      autoComplete="off"
      spellCheck={false}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  )
}
function speak(text: string, p: Props, rate = 1, end?: () => void, failed?: () => void, second = false) {
  const fail = () => {
    failed?.()
    p.notify('当前设备未能播放，请检查系统英文语音或切换浏览器。')
  }
  if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) {
    fail()
    return
  }
  const synth = window.speechSynthesis,
    u = new SpeechSynthesisUtterance(text)
  u.lang = p.accent || 'en-GB'
  const voices = synth
    .getVoices()
    .filter((v) => v.lang.startsWith('en'))
    .sort((a, b) => +b.lang.startsWith(u.lang) - +a.lang.startsWith(u.lang))
  if (voices.length) u.voice = (second && voices[1]) || voices[0]
  u.rate = rate
  u.onend = () => end?.()
  u.onerror = (e) => {
    if (e.error !== 'canceled' && e.error !== 'interrupted') fail()
    else failed?.()
  }
  synth.speak(u)
}
function resetAudio() {
  window.dispatchEvent(new Event('pr-stop-speech'))
  window.speechSynthesis?.cancel()
}
function Player({
  l,
  once,
  text,
  revealed,
  ...p
}: Context & { l: Lesson; once: boolean; text: boolean; revealed: boolean }) {
  const [rate, speed] = useState(1)
  const [axis, move] = useState(-1)
  const [played, mark] = useState(false)
  const [loop, repeat] = useState(false)
  const token = useRef(0)
  const reset = () => {
    token.current++
    move(-1)
  }
  useEffect(() => {
    window.addEventListener('pr-stop-speech', reset)
    return () => {
      token.current++
      window.removeEventListener('pr-stop-speech', reset)
      window.speechSynthesis?.cancel()
    }
  }, [])
  useEffect(() => {
    if (revealed) reset()
  }, [revealed])
  function run() {
    resetAudio()
    const t = token.current
    const play = (i: number) => {
      if (t !== token.current) return
      if (i === l.lines.length) {
        if (loop && !once) i = 0
        else {
          move(-1)
          mark(true)
          return
        }
      }
      move(i)
      speak(
        l.lines[i],
        p,
        rate,
        () => play(i + 1),
        () => {
          if (t === token.current) move(-1)
        },
        ['l1', 'l3'].includes(l.id) && i % 2 === 1
      )
    }
    play(0)
  }
  return (
    <div className="pr-player">
      <div className="pr-row">
        <button
          className="pr-primary"
          disabled={once && (played || axis >= 0)}
          onClick={axis < 0 ? run : resetAudio}
        >
          {axis < 0 ? <Play /> : <Square />}
          {axis >= 0 ? (once ? '播放中' : '停止') : played ? (once ? '已播放' : '重新播放') : '播放材料'}
        </button>
        <small>
          {axis < 0
            ? once
              ? '只播放一次'
              : '合成语音'
            : '第 ' + (axis + 1) + ' / ' + l.lines.length + ' 句'}
        </small>
      </div>
      <div className="pr-wave">
        {Array.from({ length: 48 }, (_, i) => (
          <i
            key={i}
            style={{
              height: (0.25 + 0.75 * Math.abs(Math.sin(i * 4.73 + 0.4 * i * i))) * 100 + '%',
              opacity: axis < 0 ? 0.45 : i / 48 < (axis + 1) / l.lines.length ? 1 : 0.25,
            }}
          />
        ))}
      </div>
      {!once && (
        <div className="pr-row">
          <select
            aria-label="播放速度"
            disabled={axis >= 0}
            value={rate}
            onChange={(e) => speed(+e.target.value)}
          >
            {[0.6, 0.8, 1, 1.2, 1.5].map((n) => (
              <option value={n} key={n}>
                {n}×
              </option>
            ))}
          </select>
          <label>
            <input
              disabled={axis >= 0}
              type="checkbox"
              checked={loop}
              onChange={(e) => repeat(e.target.checked)}
            />{' '}
            循环播放
          </label>
        </div>
      )}
      {text && axis >= 0 && <p lang="en">{l.lines[axis]}</p>}
    </div>
  )
}
function Dictation({ line, idx, p }: { line: string; idx: number; p: Context }) {
  const [active, go] = useState(false),
    [answer, write] = useState(''),
    [marked, check] = useState(false)
  const [hidden, hide] = useState(false)
  const [loop, repeat] = useState(false)
  const token = useRef(0)
  function stop() {
    token.current++
    repeat(false)
  }
  useEffect(() => {
    window.addEventListener('pr-stop-speech', stop)
    return () => {
      token.current++
      window.removeEventListener('pr-stop-speech', stop)
    }
  }, [])
  function play(replay = false) {
    resetAudio()
    const t = token.current
    repeat(replay)
    const next = () => {
      if (t !== token.current) return
      speak(
        line,
        p,
        0.85,
        () => {
          if (replay && t === token.current) setTimeout(next, 800)
        },
        () => {
          if (t === token.current) repeat(false)
        },
        idx % 2 === 1
      )
    }
    next()
  }
  return (
    <div className="pr-dict">
      <button className="pr-small" onClick={() => play()}>
        <Volume2 />
        复听跟读
      </button>
      <button className="pr-small" aria-pressed={loop} onClick={() => (loop ? resetAudio() : play(true))}>
        {loop ? <Square /> : <RotateCcw />}
        {loop ? '停止循环' : '单句循环'}
      </button>
      <button
        className="pr-small"
        onClick={() => {
          go(!active)
          hide(!active)
          check(false)
        }}
      >
        <PenLine />
        {active ? '收起' : '听写'}
      </button>
      {active && (
        <div className={hidden ? 'pr-mask' : ''}>
          <textarea
            maxLength={1000}
            placeholder="复听这一句，写下听到的内容…"
            value={answer}
            onChange={(e) => {
              check(false)
              write(e.target.value)
            }}
          />
          <button
            className="pr-small"
            disabled={!answer.trim()}
            onClick={() => {
              hide(false)
              check(true)
            }}
          >
            核对原句
          </button>
          {marked && <Difference answer={answer} line={line} />}
        </div>
      )}
    </div>
  )
}
function Difference({ answer, line }: { answer: string; line: string }) {
  const expected = norm(line).split(' '),
    actual = norm(answer).split(' ')
  const lengths = Array.from({ length: expected.length + 1 }, () => new Uint16Array(actual.length + 1))
  for (let i = 1; i <= expected.length; i++)
    for (let j = 1; j <= actual.length; j++) {
      lengths[i][j] =
        expected[i - 1] === actual[j - 1]
          ? lengths[i - 1][j - 1] + 1
          : Math.max(lengths[i - 1][j], lengths[i][j - 1])
    }
  const matched = new Set<number>(),
    heard = new Set<number>()
  for (let i = expected.length, j = actual.length; i > 0 && j > 0; ) {
    if (expected[i - 1] === actual[j - 1]) {
      matched.add(--i)
      heard.add(--j)
    } else if (lengths[i - 1][j] > lengths[i][j - 1]) i--
    else j--
  }
  const render = (words: string[], ok: Set<number>) => (
    <p lang="en">
      {words.map((word, i) => (
        <span key={i}>{ok.has(i) ? word : <mark>{word}</mark>} </span>
      ))}
    </p>
  )
  return (
    <div className="pr-summary">
      <b>
        匹配 {matched.size} / {expected.length} 词
      </b>
      {matched.size === expected.length && matched.size === actual.length ? (
        '完全正确'
      ) : (
        <>
          <small>原文 · 标记漏听或写错的词</small>
          {render(expected, matched)}
          <small>你的听写 · 标记不同的词</small>
          {render(actual, heard)}
        </>
      )}
    </div>
  )
}
export type Clip = {
  at: number
  title: string
  owner: string
  blob: Blob
  paperId?: string
  attemptId?: string
}
export function clips<T>(action: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('ielts-practice-recordings', 1)
    req.onerror = () => reject(req.error)
    req.onupgradeneeded = () =>
      req.result.createObjectStore('clips', { keyPath: ['owner', 'at'] }).createIndex('owner', 'owner')
    req.onsuccess = () => {
      const db = req.result
      const tx = db.transaction('clips', 'readwrite')
      const result = action(tx.objectStore('clips'))
      tx.oncomplete = () => {
        resolve(result.result)
        db.close()
      }
      tx.onabort = () => {
        reject(tx.error)
        db.close()
      }
    }
  })
}

export const clipOwner = (owner: string) => location.pathname.replace(/index\.html$/, '') + ':' + owner
type SavedClip = Omit<Clip, 'owner' | 'blob'> & { mime: string; base64: string }
export async function exportClips(owner: string): Promise<SavedClip[]> {
  const rows = await clips<Clip[]>((s) => s.index('owner').getAll(clipOwner(owner)))
  const encoded: SavedClip[] = []
  for (const { at, title, blob, paperId, attemptId } of rows) {
    const data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onerror = () => reject(reader.error)
      reader.onload = () => resolve(String(reader.result))
      reader.readAsDataURL(blob)
    })
    encoded.push({
      at,
      title,
      paperId,
      attemptId,
      mime: blob.type,
      base64: data.slice(data.indexOf(',') + 1),
    })
  }
  return encoded
}
export async function importClips(owner: string, rows: any[]): Promise<void> {
  if (!Array.isArray(rows)) throw new Error('录音备份格式无效')
  if (!rows.length) return
  // Never use URLs from a backup. Decode trusted audio types in memory.
  const account = clipOwner(owner),
    unique = new Map<number, Clip>()
  for (const row of rows) {
    if (
      !row ||
      !Number.isSafeInteger(row.at) ||
      row.at <= 0 ||
      typeof row.title !== 'string' ||
      row.title.length > 1000 ||
      typeof row.mime !== 'string' ||
      !/^audio\/(webm|mp4|ogg|aac|x-m4a|wav)(;\s*codecs="[a-z0-9., -]+"|;\s*codecs=[a-z0-9.-]+)?$/i.test(
        row.mime
      ) ||
      typeof row.base64 !== 'string' ||
      !row.base64 ||
      row.base64.length > 90_000_000
    )
      throw new Error('录音备份格式无效')
    if (unique.has(row.at)) continue
    const bytes = atob(row.base64)
    const bin = new Uint8Array(bytes.length)
    for (let i = 0; i < bytes.length; i++) bin[i] = bytes.charCodeAt(i)
    unique.set(row.at, {
      owner: account,
      at: row.at,
      title: row.title,
      paperId: typeof row.paperId === 'string' ? row.paperId : undefined,
      attemptId: typeof row.attemptId === 'string' ? row.attemptId : undefined,
      blob: new Blob([bin], { type: row.mime }),
    })
  }
  await clips((s) => {
    const existing = s.index('owner').getAllKeys(account)
    existing.onsuccess = () => {
      for (const key of existing.result) if (Array.isArray(key)) unique.delete(Number(key[1]))
      for (const clip of unique.values()) s.add(clip)
    }
    return existing
  })
}
export function ClipPlayer({ clip, remove }: { clip: Clip; remove: () => void }) {
  const [url, set] = useState('')
  useEffect(() => {
    const data = URL.createObjectURL(clip.blob)
    set(data)
    return () => URL.revokeObjectURL(data)
  }, [clip.blob])
  return (
    <div className="pr-passage">
      <div className="pr-row">
        <small>
          {stamp(clip.at)} · {clip.title}
        </small>
        <button onClick={remove} aria-label="删除录音">
          <Trash2 />
        </button>
      </div>
      <audio controls src={url || undefined} />
      <a
        download={'speaking-' + clip.at + (clip.blob.type.includes('mp4') ? '.m4a' : '.webm')}
        href={url || undefined}
      >
        下载录音
      </a>
    </div>
  )
}
function Speaking(p: Context) {
  const [topic, pick] = useState(0),
    [part, select] = useState(0),
    [index, change] = useState(0)
  const [phase, set] = useState<'ready' | 'prep' | 'speak'>('ready')
  const [recording, mark] = useState(false),
    [pending, wait] = useState(false),
    [history, list] = useState<Clip[]>([])
  const [more, expand] = useState(false)
  const recorder = useRef<MediaRecorder | null>(null),
    alive = useRef(true)
  const parts = speaking[topic].parts[part],
    question = parts[index]
  const key = clipOwner(p.userKey),
    title = speaking[topic].topic + ' · Part ' + (part + 1) + ' · ' + question
  useEffect(() => {
    alive.current = true
    clips<Clip[]>((s) => s.index('owner').getAll(key))
      .then((data) => {
        if (alive.current) list(data.reverse())
      })
      .catch(() => p.notify('本机无法打开录音库，请允许浏览器存储。'))
    return () => {
      alive.current = false
      window.speechSynthesis?.cancel()
      if (recorder.current?.state === 'recording') recorder.current.stop()
      recorder.current?.stream.getTracks().forEach((t) => t.stop())
    }
  }, [key])
  const stop = () => {
    if (recorder.current?.state === 'recording') {
      recorder.current.stop()
      recorder.current.stream.getTracks().forEach((t) => t.stop())
    }
    set('ready')
  }
  async function record() {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      p.notify('录音需要支持麦克风的浏览器和安全网页。')
      return
    }
    wait(true)
    let stream: MediaStream | undefined
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (!alive.current) {
        stream.getTracks().forEach((t) => t.stop())
        return
      }
      const rec = new MediaRecorder(stream)
      recorder.current = rec
      const chunks: Blob[] = []
      rec.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data)
      }
      rec.onstop = () => {
        rec.stream.getTracks().forEach((t) => t.stop())
        if (alive.current) {
          mark(false)
          set('ready')
        }
        if (!chunks.length) return
        const clip = {
          owner: key,
          at: Date.now(),
          title,
          blob: new Blob(chunks, { type: rec.mimeType || chunks[0].type }),
        }
        if (alive.current) {
          list((prev) => [clip, ...prev])
          addLog(p, { at: clip.at, title, kind: p.page })
        }
        clips((s) => s.put(clip)).catch(() => p.notify('录音未能持久保存，请及时下载。'))
      }
      window.speechSynthesis?.cancel()
      rec.start()
      mark(true)
      set('speak')
    } catch {
      stream?.getTracks().forEach((t) => t.stop())
      p.notify('麦克风不可用，请允许录音权限后重试。')
    } finally {
      wait(false)
    }
  }
  const locked = recording || pending
  return (
    <>
      <div className="pr-row">
        <div className="pr-tabs">
          {[0, 1, 2].map((n) => (
            <button
              disabled={locked}
              key={n}
              className={part === n ? 'selected' : ''}
              onClick={() => {
                set('ready')
                select(n)
                change(0)
              }}
            >
              Part {n + 1}
            </button>
          ))}
        </div>
        <select
          aria-label="口语话题"
          disabled={locked}
          value={topic}
          onChange={(e) => {
            pick(+e.target.value)
            set('ready')
            change(0)
          }}
        >
          {speaking.map((s, i) => (
            <option value={i} key={i}>
              {s.topic}
            </option>
          ))}
        </select>
      </div>
      <div className="pr-split">
        <section className="pr-panel">
          <div className="pr-row">
            <span className="pr-tag">{['日常问答', '个人陈述', '观点拓展'][part]}</span>
            <button
              disabled={locked}
              onClick={() => {
                window.speechSynthesis?.cancel()
                speak(parts.slice(index, part === 1 ? undefined : index + 1).join('. '), p)
              }}
            >
              <Volume2 />
              听题
            </button>
          </div>
          <h2 className="pr-en">{question}</h2>
          {part === 1 && (
            <ul>
              {parts.slice(1).map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          )}
          <div className="pr-row">
            {part !== 1 && (
              <button
                disabled={locked}
                onClick={() => {
                  change((index + 1) % parts.length)
                  set('ready')
                }}
              >
                下一题 <ChevronRight />
              </button>
            )}
            {noteButton(() => p.collect(question, 'Part ' + (part + 1), '口语素材'), '记下思路')}
          </div>
          <div className="pr-summary">
            <div className="pr-row">
              {phase === 'ready' ? (
                <b>
                  {part === 1
                    ? '准备 1 分钟，回答 1–2 分钟'
                    : part === 0
                      ? '练习限时 30 秒'
                      : '练习限时 60 秒'}
                </b>
              ) : (
                <>
                  <strong>{phase === 'prep' ? '准备中' : recording ? '录音中' : '回答中'}</strong>
                  <TimerBar
                    key={phase}
                    seconds={phase === 'prep' ? 60 : [30, 120, 60][part]}
                    done={() => {
                      if (phase === 'prep') {
                        set('ready')
                        p.notify('准备时间到，点击开始录音。')
                      } else stop()
                    }}
                  />
                </>
              )}
            </div>
            <div className="pr-actions">
              {!locked && phase === 'ready' && (
                <button onClick={() => set(part === 1 ? 'prep' : 'speak')}>
                  <Timer />
                  {part === 1 ? '准备计时' : '只计时'}
                </button>
              )}
              {!recording && phase !== 'ready' && <button onClick={stop}>结束计时</button>}
              <button className="pr-primary" disabled={pending} onClick={recording ? stop : record}>
                {recording ? (
                  <>
                    <Square />
                    停止并保存
                  </>
                ) : (
                  <>
                    <Mic />
                    {pending ? '等待授权' : '开始录音'}
                  </>
                )}
              </button>
            </div>
          </div>
          <Checklist
            key={title}
            items={[
              '连贯表达，减少重复停顿',
              '词汇准确，有具体搭配',
              '句式有变化，时态一致',
              '发音清晰，重音自然',
            ]}
          />
        </section>
        <section className="pr-panel">
          <h3>录音回放</h3>
          <p>音频仅保存在本机浏览器。清除网站数据前，请先下载要保留的录音。</p>
          {!history.length && (
            <div className="pr-hint">
              <Mic />
              还没有录音
            </div>
          )}
          {history.slice(0, more ? undefined : 5).map((clip) => (
            <ClipPlayer
              key={clip.at}
              clip={clip}
              remove={() => {
                if (confirm('删除本机这段录音？'))
                  clips((s) => s.delete([key, clip.at]))
                    .then(() => list((prev) => prev.filter((c) => c.at !== clip.at)))
                    .catch(() => p.notify('删除失败，请重试'))
              }}
            />
          ))}
          {history.length > 5 && <button onClick={() => expand(!more)}>{more ? '收起' : '展开全部'}</button>}
        </section>
      </div>
    </>
  )
}
function Checklist({ items }: { items: string[] }) {
  return (
    <details className="pr-check">
      <summary>练习后自查</summary>
      {items.map((s) => (
        <label key={s}>
          <input type="checkbox" /> {s}
        </label>
      ))}
    </details>
  )
}
function Chart({ id }: { id: number }) {
  if (id === 0)
    return (
      <figure>
        <div className="pr-key">
          <span>2015</span>
          <span>2025</span>(%)
        </div>
        {['Bus', 'Car', 'Bike', 'Walk'].map((label, i) => (
          <div key={i} className="pr-bars">
            <b>{label}</b>
            <div>
              {[
                [35, 42],
                [40, 20],
                [10, 23],
                [15, 15],
              ][i].map((n, k) => (
                <div key={k} style={{ width: n * 2 + '%' }}>
                  {n}
                </div>
              ))}
            </div>
          </div>
        ))}
      </figure>
    )
  if (id === 1)
    return (
      <figure>
        <div className="pr-key">
          <span>Central</span>
          <span>North</span>(visits per day)
        </div>
        <svg
          role="img"
          aria-label="Central 200, 300, 350, 450. North 400, 350, 250, 300."
          className="pr-graph"
          viewBox="0 0 330 197"
        >
          {[0, 100, 200, 300, 400, 500].map((n) => (
            <g key={n}>
              <text x={3} y={171 - n * 0.31}>
                {n}
              </text>
              <path d={'M30 ' + (167 - n * 0.31) + ' H318'} stroke="#dbe4ee" />
            </g>
          ))}
          {[
            [200, 300, 350, 450],
            [400, 350, 250, 300],
          ].map((a, i) => (
            <g key={i}>
              <polyline
                points={a.map((n, k) => 44 + 85 * k + ',' + (167 - n * 0.31)).join(' ')}
                fill="none"
                stroke={i ? '#258272' : '#2656c1'}
                strokeWidth="2.5"
              />
              {a.map((n, k) => (
                <circle key={k} cx={44 + 85 * k} cy={167 - n * 0.31} r="3" fill={i ? '#258272' : '#2656c1'} />
              ))}
            </g>
          ))}
          {[2010, 2015, 2020, 2025].map((y, i) => (
            <text key={i} x={31 + i * 85} y={188}>
              {y}
            </text>
          ))}
        </svg>
      </figure>
    )
  if (id === 2)
    return (
      <figure>
        <div className="pr-row">
          {[
            [40, 25, 20, 15],
            [30, 20, 35, 15],
          ].map(([a, b, c, d], i) => (
            <div className="pr-pie" key={i}>
              <div
                style={{
                  background:
                    'conic-gradient(#2656c1 ' +
                    a +
                    '%, #258272 ' +
                    a +
                    '% ' +
                    (a + b) +
                    '%, #efb760 ' +
                    (a + b) +
                    '% ' +
                    (100 - d) +
                    '%, #929cb0 ' +
                    (100 - d) +
                    '%)',
                }}
              />
              <b>{i ? 2025 : 2000}</b>
              {['Housing', 'Food', 'Travel', 'Other'].map((name, k) => (
                <small key={k}>
                  <i style={{ background: ['#2656c1', '#258272', '#efb760', '#929cb0'][k] }} />
                  {name} {[a, b, c, d][k]}%
                </small>
              ))}
            </div>
          ))}
        </div>
      </figure>
    )
  if (id === 3)
    return (
      <figure>
        <table>
          <tbody>
            {[
              ['Year', 'Art', 'History', 'Science'],
              [2005, 87, 175, 113],
              [2015, 145, 153, 176],
              [2025, 231, 115, 192],
            ].map((row) => (
              <tr key={row[0]}>
                {row.map((n) => (
                  <td key={n}>{n}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </figure>
    )
  if (id === 4)
    return (
      <figure>
        {[
          ['Fields', 'Houses', 'Park', 'Farm', 'Shop', 'Woods'],
          ['School', 'Houses', 'Park', 'Flats', 'Market', 'Flats'],
        ].map((a, i) => (
          <div key={i}>
            <b>{i ? 2025 : 1990}　↑ N</b>
            <div className="pr-map">
              {a.map((s, k) => (
                <span key={k}>{s}</span>
              ))}
              <small>MAIN ROAD</small>
            </div>
          </div>
        ))}
      </figure>
    )
  if (id === 5)
    return (
      <figure className="pr-steps">
        {[
          'Wash apples',
          'Sort and crush',
          'Press pulp',
          'Filter liquid',
          'Heat to 80 °C',
          'Cool and bottle',
          'Send to stores',
        ].map((step, i) => (
          <span key={i}>{step}</span>
        ))}
      </figure>
    )
  return null
}
type Version = { at: number; id: number; text: string; mode: string }
const modes = ['整篇作文', '段落练习', '改写题干', '中译英']
function Writing(p: Context) {
  const [id, pick] = useState(0),
    [mode, choose] = useState(0),
    [timed, start] = useState(false)
  const [previous, compare] = useState(0)
  const e = essays[id],
    task = id < 6 ? 1 : 2
  const key = 'essay-' + id + '-' + mode
  const draft = p.data[key] || ''
  const versions: Version[] = (p.data.versions || []).filter(
    (v: Version) => v.id === id && v.mode === modes[mode]
  )
  const count = (draft.match(/[a-z]+(?:['’-][a-z]+)*/gi) || []).length
  const minutes = mode === 0 ? (task === 1 ? 20 : 40) : mode === 1 ? 8 : 3
  const change = (i: number) => {
    if (timed && !confirm('切换题目会结束计时，草稿仍将保留。')) return
    pick(i)
    start(false)
    compare(0)
  }
  const preserve = () => {
    const at = Date.now()
    addLog(
      p,
      { kind: 'writing', title: e.title + ' · ' + count + ' 词', at },
      { versions: [{ id, at, mode: modes[mode], text: draft }, ...(p.data.versions || [])] }
    )
    compare(0)
    p.notify('已保存这个版本')
  }
  return (
    <>
      <div className="pr-row">
        <div className="pr-tabs">
          {[1, 2].map((t) => (
            <button key={t} className={t === task ? 'selected' : ''} onClick={() => change(t === 1 ? 0 : 6)}>
              Task {t}
            </button>
          ))}
        </div>
        <select aria-label="写作题型" value={id} onChange={(e) => change(+e.target.value)}>
          {essays.map(
            (item, i) =>
              i < 6 === (task === 1) && (
                <option value={i} key={i}>
                  {item.topic}
                </option>
              )
          )}
        </select>
      </div>
      <div className="pr-split">
        <section className="pr-panel">
          <span className="pr-tag">{e.topic}</span>
          <h2 className="pr-en">{e.title}</h2>
          <p lang="en">{e.prompt}</p>
          <Chart id={id} />
          {noteButton(() => p.collect(e.prompt, e.title, '写作素材'), '收藏题目')}
          <Checklist
            key={id}
            items={[
              task === 1 ? '概括主要趋势，用数据作比较' : '回应题目，论点有支撑',
              '段落衔接清晰',
              '词义与搭配准确',
              '句式有变化，语法准确',
            ]}
          />
        </section>
        <section className="pr-panel">
          <div className="pr-row">
            <select
              aria-label="写作模式"
              disabled={timed}
              value={mode}
              onChange={(e) => {
                choose(+e.target.value)
                compare(0)
              }}
            >
              {modes.map((m, n) => (
                <option key={n} value={n}>
                  {m}
                </option>
              ))}
            </select>
            {timed ? (
              <>
                <TimerBar
                  seconds={minutes * 60}
                  done={() => {
                    start(false)
                    p.notify('计时结束，当前草稿已自动保留')
                  }}
                />
                <button onClick={() => start(false)}>结束</button>
              </>
            ) : (
              <button onClick={() => start(true)}>
                <Timer />
                {minutes} 分钟
              </button>
            )}
          </div>
          {mode === 3 && (
            <div className="pr-summary">
              <b>把这句话译成英文</b>
              <span>{translations[id][0]}</span>
            </div>
          )}
          <textarea
            className="pr-draft"
            lang="en"
            placeholder={
              [
                'Write your response here…',
                'Write one paragraph with a clear focus…',
                'Restate the question in your own words…',
                'Translate the sentence into English…',
              ][mode]
            }
            value={draft}
            onChange={(ev) => p.save({ [key]: ev.target.value })}
          />
          <div className="pr-row">
            <small>
              {count} {mode === 0 ? '/ ' + (task === 1 ? 150 : 250) : ''} 词　·　自动保留草稿
            </small>
            <button
              className="pr-primary"
              disabled={!draft.trim() || draft === versions[0]?.text}
              onClick={preserve}
            >
              保存版本
            </button>
          </div>
          {mode === 3 && draft.trim() && (
            <details key={id}>
              <summary>对照参考译文</summary>
              <p lang="en">{translations[id][1]}</p>
              {noteButton(
                () => p.collect(translations[id][1], e.title, '写作素材', translations[id][0]),
                '收藏参考译文'
              )}
            </details>
          )}
          {draft.trim() && noteButton(() => p.collect(draft, e.title, '写作素材'), '摘录到我的积累')}
        </section>
      </div>
      {versions.length > 0 && (
        <section className="pr-panel">
          <div className="pr-row">
            <h3>修改对照</h3>
            <select aria-label="选择历史稿件" value={previous} onChange={(e) => compare(+e.target.value)}>
              {versions.map((v, i) => (
                <option key={i} value={i}>
                  第 {versions.length - i} 稿 · {stamp(v.at)}
                </option>
              ))}
            </select>
          </div>
          <div className="pr-split">
            <div>
              <small>历史版本</small>
              <p className="pr-copy">{versions[previous]?.text}</p>
            </div>
            <div>
              <small>当前草稿</small>
              <p className="pr-copy">{draft}</p>
            </div>
          </div>
        </section>
      )}
    </>
  )
}
function Notes(p: Context) {
  const [tab, choose] = useState('全部笔记'),
    [search, find] = useState('')
  const [attempts, mark] = useState<Record<string, string>>({}),
    [shown, show] = useState<Record<string, boolean>>({})
  const deleted = new Set(removed(p))
  const notes: Note[] = (p.data.notes || []).filter((n: Note) => !deleted.has(n.at))
  const match = (s: string) => s.toLowerCase().includes(search.toLowerCase().trim())
  const filtered = notes.filter(
    (n) => (tab === '全部笔记' || tab === n.type) && match(n.text + n.comment + n.source)
  )
  const errors = useMemo(() => {
    const seen = new Set<string>()
    return logsOf(p).flatMap((e) =>
      e.answers
        ? all
            .filter((l) => e.lessons?.includes(l.id))
            .flatMap((l) =>
              l.qs.flatMap((q, i) => {
                const key = l.id + '-' + i
                if (
                  olderSet(e, l, i) ||
                  seen.has(key) ||
                  (e.filter && q.type !== e.filter && e.filter !== '@' + key)
                )
                  return []
                seen.add(key)
                if (right(e.answers?.[key], q)) return []
                return [{ e, l, q, key }]
              })
            )
        : []
    )
  }, [p.data.logs])
  const wrong = errors.filter(({ e, l, q, key }) => match(l.title + q.stem + (e.reasons?.[key] || '')))
  return (
    <>
      <div className="pr-row">
        <div className="pr-tabs">
          {['全部笔记', ...kinds, '错题本'].map((t) => (
            <button
              key={t}
              className={t === tab ? 'selected' : ''}
              onClick={() => {
                choose(t)
                find('')
              }}
            >
              {t}
              {t === '错题本' ? ' ' + errors.length : ''}
            </button>
          ))}
        </div>
      </div>
      {tab === '错题本' && (
        <div className="pr-actions">
          <a href="#listening/history/wrong">
            查看真题听力错题 <ChevronRight />
          </a>
          <a href="#reading/history/wrong">
            查看真题阅读错题 <ChevronRight />
          </a>
        </div>
      )}
      <div className="pr-row">
        <input
          type="search"
          placeholder="搜索内容、来源或错因"
          value={search}
          onChange={(e) => find(e.target.value)}
        />
        <button
          className="pr-primary"
          onClick={() => p.collect('', '', kinds.includes(tab) ? tab : kinds[0])}
        >
          <Plus />
          新建笔记
        </button>
      </div>
      {tab === '错题本' ? (
        <>
          <p>列出最近一次还没答对的听力与阅读题目。独立重做答对后，该题将移出错题本。</p>
          {!wrong.length && (
            <section className="pr-panel pr-hint">
              <Check />
              没有待重做的题目
            </section>
          )}
          {wrong.map(({ l, q, key, e }) => (
            <section className="pr-panel" key={key}>
              <div className="pr-row">
                <b>{l.title}</b>
                <small>
                  {e.reasons?.[key] || q.type} · {stamp(e.at)}
                </small>
              </div>
              {isL(l) ? (
                <Player {...p} once={false} text={false} revealed={false} l={l} />
              ) : (
                <details>
                  <summary>展开阅读材料</summary>
                  {l.lines.map((s, i) => (
                    <p lang="en" key={i}>
                      {letter(i)}　{s}
                    </p>
                  ))}
                </details>
              )}
              <p lang="en">{q.stem}</p>
              <VisualPrompt id={key} />
              <QuestionInput
                q={q}
                value={attempts[key] || ''}
                onChange={(v) => {
                  mark({ ...attempts, [key]: v })
                  show({ ...shown, [key]: false })
                }}
              />
              <div className="pr-row">
                <button
                  disabled={!attempts[key]?.trim()}
                  onClick={() => {
                    if (right(attempts[key], q)) {
                      addLog(p, {
                        kind: 'notes',
                        title: '错题重练 · ' + l.title,
                        at: Date.now(),
                        answers: { [key]: q.answer },
                        lessons: [l.id],
                        filter: '@' + key,
                        score: 1,
                        total: 1,
                      })
                      p.notify('回答正确，已移出错题本。')
                    } else show({ ...shown, [key]: true })
                  }}
                >
                  核对答案
                </button>
              </div>
              {shown[key] && (
                <div className="pr-answer">
                  <b>参考答案　{q.answer}</b>
                  <p>{l.lines[q.line - 1]}</p>
                  {q.why}
                </div>
              )}
            </section>
          ))}
        </>
      ) : filtered.length ? (
        <div className="pr-grid">
          {filtered.map((n) => (
            <section className="pr-panel" key={n.at}>
              <div className="pr-row">
                <span className="pr-tag">{n.type}</span>
                <small>{stamp(n.at)}</small>
              </div>
              <p className="pr-copy">{n.text}</p>
              {n.comment && <p>{n.comment}</p>}
              <small>{n.source}</small>
              <div className="pr-row">
                <button
                  onClick={() =>
                    p.addWord(n.text.length < 60 ? n.text.split(' → ')[0] : '', n.text, n.source)
                  }
                >
                  <Plus />
                  加入单词库
                </button>
                <div className="pr-actions">
                  <button aria-label="编辑笔记" onClick={() => p.editNote(n)}>
                    <PenLine />
                  </button>
                  <button
                    aria-label="删除笔记"
                    onClick={() => {
                      if (confirm('确定删除这条笔记？')) p.save(withoutNote(p, n.at))
                    }}
                  >
                    <Trash2 />
                  </button>
                </div>
              </div>
            </section>
          ))}
        </div>
      ) : (
        <section className="pr-panel pr-hint">
          <BookMarked />
          <h3>{search ? '没有找到相关笔记' : '开始第一条积累'}</h3>
          <p>在练习时摘录原句，或在这里记录想要反复使用的表达。</p>
        </section>
      )}
    </>
  )
}
function Daily(p: Context) {
  const reading = p.page === 'reading',
    kind = reading ? 'reading' : 'listening'
  const choices = moreLessons[kind]
  const now = new Date()
  const [index, pick] = useState(
    Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000) % choices.length
  )
  const [title, path, prompt] = choices[index]
  const [reflection, setText] = useState('')
  const [confidence, rate] = useState(['', '', ''])
  const logs = logsOf(p).filter((e) => e.kind === kind && e.reflection && !e.lessons)
  const link = 'https://learnenglish.britishcouncil.org/free-resources/' + kind + '/b2/' + path
  const switchLesson = () => {
    if ((reflection || confidence.some(Boolean)) && !confirm('更换将清空这一次的复盘草稿，继续吗？')) return
    pick((index + 1) % choices.length)
    setText('')
    rate(['', '', ''])
  }
  return (
    <section className="pr-panel">
      <div className="pr-row">
        <span className="pr-tag">今日拓展 · B2</span>
        <button className="pr-small" onClick={switchLesson}>
          <RotateCcw />
          换一篇
        </button>
      </div>
      <div className="pr-row">
        <h3>{title}</h3>
        <a target="_blank" rel="noreferrer" href={link}>
          打开 British Council {reading ? '文章' : '音频'} <ExternalLink />
        </a>
      </div>
      <details className="pr-check">
        <summary>
          {reading ? '读后复盘' : '记录三遍听力感受'}
          {logs.length ? ' · 已记录 ' + logs.length + ' 次' : ''}
        </summary>
        <p>
          {reading
            ? '在原站独立阅读，完成检测后再回到这里，用一句英文整理收获。'
            : '在原站先盲听，再带题复听，最后对照文本。选一句跟读并用英文复述。'}
        </p>
        <p lang="en">{prompt}</p>
        {!reading && (
          <div>
            <small>自评听懂的比例</small>
            <div className="pr-actions">
              {['第一遍', '带题复听', '对照文本'].map((label, i) => (
                <label key={i}>
                  {label}{' '}
                  <select
                    aria-label={label}
                    value={confidence[i]}
                    onChange={(e) => rate(confidence.map((v, k) => (k === i ? e.target.value : v)))}
                  >
                    <option value="">—</option>
                    {Array.from({ length: 11 }, (_, j) => (
                      <option key={j}>{j * 10}%</option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          </div>
        )}
        <textarea
          placeholder="写下英文回应或练习心得…"
          value={reflection}
          onChange={(e) => setText(e.target.value)}
        />
        <div className="pr-row">
          <button
            disabled={!reflection.trim()}
            className="pr-primary"
            onClick={() => {
              addLog(p, {
                at: Date.now(),
                kind,
                title,
                reflection,
                confidence: reading ? undefined : confidence,
              })
              setText('')
              rate(['', '', ''])
              p.notify('已保存学习记录')
            }}
          >
            保存复盘
          </button>
          <button onClick={() => p.addWord('', '', title)}>
            <Plus />
            记录生词
          </button>
        </div>
        {logs.map((e) => (
          <div className="pr-passage" key={e.at}>
            <small>
              {stamp(e.at)}　{e.title}
            </small>
            {e.confidence?.some(Boolean) && (
              <small>盲听 → 复听 → 对照　{e.confidence.map((v) => v || '—').join(' → ')}</small>
            )}
            <p>{e.reflection}</p>
          </div>
        ))}
      </details>
    </section>
  )
}

function VisualPrompt({ id }: { id: string }) {
  if (id === 'r4-5')
    return (
      <figure className="pr-observations">
        <table lang="en">
          <caption>North Bay · Daily observations</caption>
          <tbody>
            <tr>
              <th scope="col">Site</th>
              <th scope="col">Reading</th>
              <th scope="col">Time</th>
            </tr>
            <tr>
              <td>Landing stage</td>
              <td>Water depth</td>
              <td>____</td>
            </tr>
          </tbody>
        </table>
      </figure>
    )
  if (id !== 'r4-6') return null
  return (
    <figure>
      <svg
        className="pr-graph"
        viewBox="0 0 320 158"
        role="img"
        aria-label="Side view of the landing stage. An arrow points to a vertical measuring device beside the water."
      >
        <rect x="0" y="94" width="320" height="64" fill="#cde9fa" />
        <path d="M0 94h320" stroke="#4e91b5" strokeWidth="2" />
        <path d="M20 43v105 M104 43v105 M6 43h117" stroke="#91674e" strokeWidth="13" />
        <text x="10" y="26">
          Landing stage
        </text>
        <rect x="121" y="23" width="22" height="122" rx="2" fill="#ffdf92" stroke="#8b5d29" />
        {Array.from({ length: 15 }, (_, i) => (
          <path
            key={i}
            d={'M143 ' + (29 + 8 * i) + 'h-' + (i % 2 ? 7 : 14)}
            stroke="#724718"
            strokeWidth="1.5"
          />
        ))}
        <path d="M217 53h-64m8-6-8 6 8 6" fill="none" stroke="#2656c1" strokeWidth="2" />
        <rect
          x="222"
          y="36"
          width="90"
          height="32"
          rx="6"
          fill="#fff"
          stroke="#2656c1"
          strokeDasharray="4 3"
        />
        <text x="243" y="56">
          ______
        </text>
        <text x="210" y="117">
          Seawater
        </text>
      </svg>
    </figure>
  )
}

function LocalAudio({ notify }: { notify: (message: string) => void }) {
  const [track, setTrack] = useState<File>()
  const [rate, speed] = useState(1)
  const [a, start] = useState(0),
    [b, end] = useState<number>()
  const [ready, enable] = useState(false)
  const [error, warn] = useState(false)
  const audio = useRef<HTMLAudioElement>(null)
  const stamp = (t: number) => format(Math.floor(t)) + '.' + (Math.floor(t * 10) % 10)
  useEffect(() => {
    const player = audio.current
    if (!track || !player) return
    const src = URL.createObjectURL(track)
    player.src = src
    return () => {
      player.pause()
      player.removeAttribute('src')
      player.load()
      URL.revokeObjectURL(src)
    }
  }, [track])
  useEffect(() => {
    const player = audio.current
    if (!player || b === undefined) return
    const check = () => {
      if (!player.paused && (player.currentTime >= b || player.currentTime < a - 0.05)) player.currentTime = a
    }
    const timer = window.setInterval(check, 40)
    return () => window.clearInterval(timer)
  }, [a, b])
  function load(file?: File) {
    enable(false)
    warn(false)
    start(0)
    end(undefined)
    setTrack(file)
  }
  function setB() {
    const player = audio.current
    if (!player) return
    if (player.currentTime < a + 0.25) {
      notify('请先播放或拖动进度，B 点至少晚于 A 点 0.25 秒。')
      return
    }
    end(player.currentTime)
    player.currentTime = a
    player.play().catch(() => notify('点击播放器继续播放。'))
  }
  return (
    <details
      className="pr-panel pr-local"
      onToggle={(e) => {
        if (!e.currentTarget.open) audio.current?.pause()
      }}
    >
      <summary>用自己的音频精听　·　变速与 A–B 循环</summary>
      <small>只在此页播放，不上传、不保存。离开本页后需重新选择文件。</small>
      <input
        type="file"
        accept="audio/*"
        aria-label="选择本机音频"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) load(file)
          e.target.value = ''
        }}
      />
      {track && (
        <div>
          <div className="pr-row">
            <b>{track.name}</b>
            <button className="pr-small" onClick={() => load()}>
              移除
            </button>
          </div>
          <audio
            ref={audio}
            controls
            preload="metadata"
            onLoadedMetadata={(e) => {
              enable(true)
              e.currentTarget.playbackRate = rate
            }}
            onPlay={(e) => {
              if (b !== undefined && (e.currentTarget.currentTime < a || e.currentTarget.currentTime >= b))
                e.currentTarget.currentTime = a
            }}
            onEnded={(e) => {
              if (b !== undefined) {
                e.currentTarget.currentTime = a
                e.currentTarget.play().catch(() => notify('请点击播放继续。'))
              }
            }}
            onError={() => {
              enable(false)
              warn(true)
            }}
          />
          {error ? (
            <p role="alert">此文件无法播放，请换用浏览器支持的音频格式，如 MP3 或 WAV。</p>
          ) : (
            <div className="pr-actions">
              <select
                aria-label="本机音频倍速"
                value={rate}
                disabled={!ready}
                onChange={(e) => {
                  speed(+e.target.value)
                  if (audio.current) audio.current.playbackRate = +e.target.value
                }}
              >
                {[0.5, 0.75, 0.9, 1, 1.25, 1.5, 2].map((n) => (
                  <option value={n} key={n}>
                    {n}×
                  </option>
                ))}
              </select>
              <button
                disabled={!ready}
                onClick={() => {
                  start(audio.current?.currentTime || 0)
                  end(undefined)
                }}
              >
                设 A　{stamp(a)}
              </button>
              {b === undefined ? (
                <button disabled={!ready} onClick={setB}>
                  设 B 并循环
                </button>
              ) : (
                <button className="selected" onClick={() => end(undefined)}>
                  B　{stamp(b)} · 取消循环
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </details>
  )
}
