import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  CircleX,
  Clock3,
  Flag,
  Headphones,
  RotateCcw,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react'
import type { Attempt, Mode, SessionConfig, Word } from './types'
import './session.css'

interface Props {
  config: SessionConfig
  snapshot?: string
  onSnapshot?: (raw: string | null) => void
  onAnswer: (a: Attempt) => void
  onFinish: (attempts: Attempt[]) => void
  exit: () => void
  notify: (s: string) => void
}

type PromptMode = Exclude<Mode, 'mixed'>
type Step = { wordId: string; mode: PromptMode; group: number; repeat?: boolean }
type State = {
  steps: Step[]
  index: number
  attempts: Attempt[]
  input: string
  revealed: boolean
  started: number
  deadline: number
  finished: number
  retry: boolean
}
const labels = {
  card: '回忆词义',
  meaning: '英译中',
  english: '中译英',
  spell: '单词拼写',
  listen: '听音写词',
  cloze: '语境填空',
  synonym: '同义替换',
  mixed: '混合练习',
}
const titles = { learn: '新词学习', review: '今日复习', practice: '专项练习', test: '单词测试' }
const ratings = ['不认识', '有点模糊', '认识', '很熟悉'] as const
const normalize = (s: string) =>
  s.normalize('NFKC').trim().replace(/\s+/g, ' ').replace(/[‘’]/g, "'").replace(/[‐‑–]/g, '-').toLowerCase()
const formatTime = (seconds: number) =>
  [Math.floor(seconds / 60), seconds % 60].map((v) => String(v).padStart(2, '0')).join(':')
const canRead = () =>
  typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined'
const optionsMode = (mode: Mode) => mode === 'meaning' || mode === 'english' || mode === 'synonym'

function blankSentence(w: Word) {
  const escaped = w.word.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  if (!escaped) return ''
  const search = new RegExp('(^|[^a-zA-Z])' + escaped + '(?=$|[^a-zA-Z])', 'gi')
  for (const example of [w.example, w.collocation]) {
    if (example && normalize(example) !== normalize(w.word)) {
      const masked = example.replace(search, '$1________')
      if (example !== masked) return masked
    }
  }
  return ''
}

export function supportsMode(w: Word, mode: Mode): boolean {
  if (!w.word.trim() || !w.zh?.trim()) return false
  if (mode === 'cloze') return !!blankSentence(w)
  if (mode === 'synonym') return !!w.synonym?.trim() && normalize(w.synonym) !== normalize(w.word)
  if (mode === 'listen') return canRead()
  return true
}

// Used only for distractors when the selected library is very small.
const fillers = [
  ['bicycle', '自行车'],
  ['orchard', '果园'],
  ['dawn', '黎明'],
  ['volcano', '火山'],
  ['approve', '批准'],
  ['depth', '深度'],
  ['elastic', '有弹性的'],
  ['require', '需要'],
].map(([word, zh]) => ({ word, zh }))

function choices(w: Word, step: Step, pool: Word[], seed: string) {
  const mode = step.mode
  if (!optionsMode(mode)) return []
  const key = mode === 'meaning' ? 'zh' : 'word'
  const result = [w[key]]
  let n = 5381
  for (const char of seed) n = (Math.imul(n, 33) + char.charCodeAt(0)) >>> 0
  const rand = (max: number) => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0
    return n % max
  }
  const add = (other: { word: string; zh: string }) => {
    if (
      !other.zh ||
      !other.word ||
      normalize(other.word) === normalize(w.word) ||
      normalize(other.zh) === normalize(w.zh)
    )
      return
    if (mode === 'synonym' && w.synonym?.toLowerCase().includes(other.word.toLowerCase())) return
    if (!result.some((s) => normalize(s) === normalize(other[key]))) result.push(other[key])
  }
  if (pool.length) {
    const start = rand(pool.length)
    for (let i = 0; i < pool.length && result.length < 4; i++) add(pool[(start + i) % pool.length])
  }
  for (const alt of fillers) if (result.length < 4) add(alt)
  for (let i = result.length - 1; i > 0; i--) {
    const j = rand(i + 1)
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

function buildSteps(config: SessionConfig) {
  const study = config.kind === 'learn' || config.kind === 'review'
  const group = config.group && [5, 10, 15, 20].includes(config.group) ? config.group : 10
  const selected = config.words.filter((w) => supportsMode(w, study ? 'card' : config.mode))
  const make = (w: Word, mode: Mode, i: number): Step => {
    const preferred: PromptMode[] = ['meaning', 'spell', 'listen', 'english', 'cloze', 'synonym']
    const fallback: PromptMode[] = ['meaning', 'spell', 'english']
    const weak =
      (config.kind === 'review' || config.kind === 'practice') &&
      mode === 'mixed' &&
      config.weak &&
      Object.hasOwn(config.weak, w.id)
        ? config.weak[w.id]
        : []
    const focus = Array.isArray(weak)
      ? weak.find(
          (m): m is PromptMode => m !== 'card' && m !== 'mixed' && preferred.includes(m) && supportsMode(w, m)
        )
      : undefined
    const candidate = focus || preferred[i % preferred.length]
    const exercise = supportsMode(w, candidate) ? candidate : fallback[i % fallback.length]
    return { wordId: w.id, mode: mode === 'mixed' ? exercise : mode, group: Math.floor(i / group) + 1 }
  }
  if (!study)
    return selected.map((w, i) =>
      make(w, config.kind === 'test' && config.mode === 'card' ? 'meaning' : config.mode, i)
    )
  const queue: Step[] = []
  for (let i = 0; i < selected.length; i += group) {
    const batch = selected.slice(i, i + group)
    queue.push(...batch.map((w, j) => make(w, 'card', i + j)))
    queue.push(...batch.map((w, j) => make(w, 'mixed', i + j)))
  }
  return queue
}

function fresh(steps: Step[], seconds: number, retry = false): State {
  const started = Date.now()
  return {
    steps,
    index: 0,
    attempts: [],
    input: '',
    revealed: false,
    started,
    finished: 0,
    deadline: seconds > 0 ? started + seconds * 1000 : 0,
    retry,
  }
}

function restore(key: string, config: SessionConfig, words: Map<string, Word>, snapshot?: string): State {
  for (const read of [() => snapshot, () => localStorage.getItem(key)]) {
    try {
      const old = JSON.parse(read() || 'null') as (State & { sessionId?: string }) | null
      if (
        old &&
        (!old.sessionId || old.sessionId === config.id) &&
        !old.finished &&
        old.steps[old.index] &&
        old.steps.every((s) => words.has(s.wordId)) &&
        Array.isArray(old.attempts)
      )
        return old
    } catch {
      /* Ignore invalid snapshots or unavailable browser storage. */
    }
  }
  return fresh(buildSteps(config), config.kind === 'test' ? config.seconds : 0)
}

function WordDetail({ word: w }: { word: Word }) {
  return (
    <div className="se-detail">
      <strong>{w.zh}</strong>
      {w.collocation && <span className="se-collocation">{w.collocation}</span>}
      {w.example && (
        <blockquote lang="en">
          {w.example}
          {w.translation && <small>{w.translation}</small>}
        </blockquote>
      )}
      {w.synonym && <small>近义表达 · {w.synonym}</small>}
      {w.derivatives && <small>词族与派生 · {w.derivatives}</small>}
      {w.usage && <small>读写提示 · {w.usage}</small>}
      {w.note && <small>我的笔记 · {w.note}</small>}
      {w.source && <small>来源 · {w.source}</small>}
    </div>
  )
}

export default function Session(props: Props) {
  return <Study key={props.config.id} {...props} />
}

function Study({ config, exit, onAnswer, onFinish, notify, snapshot, onSnapshot }: Props) {
  const storageKey = 'ielts-session:' + config.id
  const words = useMemo(() => new Map(config.words.map((w) => [w.id, w])), [config.words])
  const [s, set] = useState(() => restore(storageKey, config, words, snapshot))
  const lastSnapshot = useRef<string | null>(snapshot || null)
  const [now, updateNow] = useState(Date.now)
  const [confirm, setConfirm] = useState(false)
  const [noAudio, setNoAudio] = useState(false)
  const [slow, setSlow] = useState(false)
  const field = useRef<HTMLInputElement>(null)
  const finished = useRef(false)
  const storageWarning = useRef(false)
  const test = config.kind === 'test' && !s.retry
  const study = (config.kind === 'review' || config.kind === 'learn') && !s.retry
  const step = s.steps[s.index]
  const word = words.get(step?.wordId)
  const mode = step?.mode
  const feedback = s.attempts[s.index]
  const isCard = mode === 'card'
  const expected = word && (mode === 'meaning' || isCard) ? word.zh : word?.word || ''
  const options = useMemo(
    () => (word && step ? choices(word, step, config.pool, config.id + ':' + s.index) : []),
    [config.id, config.pool, word, step, s.index]
  )
  const left = Math.max(0, Math.ceil((s.deadline - now) / 1000))
  const total = s.steps.length
  const library = config.library === 'mine' ? '我的单词库' : '系统单词库'
  const header = s.retry ? '错词重练' : titles[config.kind]
  const stopAudio = () => {
    if (canRead()) speechSynthesis.cancel()
  }
  const saveProgress = (next: State) => {
    const raw = next.finished || !next.steps.length ? null : JSON.stringify({ ...next, sessionId: config.id })
    if (lastSnapshot.current !== raw) {
      lastSnapshot.current = raw
      onSnapshot?.(raw)
    }
    try {
      if (raw === null) localStorage.removeItem(storageKey)
      else localStorage.setItem(storageKey, raw)
    } catch {
      if (!storageWarning.current) {
        storageWarning.current = true
        notify('此浏览器无法暂存本轮进度，请尽量在本页完成练习。')
      }
    }
  }
  useLayoutEffect(() => {
    saveProgress(s)
  }, [s, storageKey])
  useEffect(() => {
    if (!s.deadline || s.finished) return
    const timer = window.setInterval(() => updateNow(Date.now()), 300)
    return () => clearInterval(timer)
  }, [s.deadline, s.finished])

  function finish(next: State) {
    if (finished.current) return
    finished.current = true
    stopAudio()
    const final = { ...next, finished: Date.now() }
    saveProgress(final)
    setConfirm(false)
    set(final)
    onFinish(final.attempts)
  }
  useEffect(() => {
    if (s.deadline && !s.finished && left === 0 && total) finish(s)
  }, [left, s.deadline, s.finished, total])
  function speak(text: string, rate = 1) {
    if (!canRead()) {
      setNoAudio(true)
      return
    }
    try {
      stopAudio()
      const utter = new SpeechSynthesisUtterance(text)
      try {
        utter.lang = localStorage.getItem('studio-accent') || 'en-GB'
      } catch {
        utter.lang = 'en-GB'
      }
      const voice = speechSynthesis.getVoices().find((v) => v.lang.replace('_', '-') === utter.lang)
      if (voice) utter.voice = voice
      utter.rate = rate
      utter.onstart = () => setNoAudio(false)
      utter.onerror = (e) => {
        if (e.error !== 'interrupted' && e.error !== 'canceled') setNoAudio(true)
      }
      speechSynthesis.speak(utter)
    } catch {
      setNoAudio(true)
    }
  }
  useEffect(() => {
    setNoAudio(false)
    if (!s.finished && !feedback && word) {
      if (mode === 'listen') speak(word.word, slow ? 0.7 : 1)
      if (!isCard && !optionsMode(mode) && window.matchMedia('(pointer:fine)').matches) field.current?.focus()
    }
    return stopAudio
  }, [s.index, s.started, s.finished, mode])

  function advance(next: State) {
    if (next.index >= next.steps.length - 1) finish(next)
    else set({ ...next, index: next.index + 1, input: '', revealed: false })
  }

  function answer(value: string, rating?: 0 | 1 | 2 | 3) {
    if (!word || feedback || finished.current) return
    if (s.deadline && Date.now() >= s.deadline) {
      finish(s)
      return
    }
    const correct = rating === undefined ? normalize(value) === normalize(expected) : rating >= 2
    const a: Attempt = {
      id: config.id + '-' + s.started + '-' + s.index,
      wordId: word.id,
      mode,
      correct,
      library: config.library,
      answer: value.trim(),
      expected,
      rating,
      at: Date.now(),
    }
    const next = { ...s, attempts: [...s.attempts, a] }
    if (study && rating === 0 && !step.repeat) {
      const steps = [...s.steps]
      let at = s.index + 1
      while (steps[at]?.mode === 'card' && steps[at]?.group === step.group) at++
      steps.splice(at, 0, { ...step, repeat: true })
      next.steps = steps
    }
    onAnswer(a)
    if (test || isCard) advance(next)
    else set(next)
  }
  function retry(steps: Step[]) {
    const unique = steps.filter(
      (s, i, list) => list.findIndex((other) => s.wordId === other.wordId && other.mode === s.mode) === i
    )
    finished.current = false
    updateNow(Date.now())
    set(fresh(unique, 0, true))
  }
  function leave() {
    saveProgress(s)
    stopAudio()
    exit()
  }
  function useSpelling() {
    stopAudio()
    set({
      ...s,
      steps: s.steps.map((p, i) => (p.mode === 'listen' && i >= s.index ? { ...p, mode: 'spell' } : p)),
      input: '',
    })
    notify('本轮剩余听写题已改为拼写练习')
  }

  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (
        document.querySelector('dialog[open]') ||
        !word ||
        s.finished ||
        confirm ||
        event.isComposing ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.repeat
      )
        return
      const target = event.target as HTMLElement
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable) return
      const n = Number(event.key) - 1
      if (n >= 0 && n < 4 && !feedback) {
        if (isCard && s.revealed) answer(ratings[n], n as 0 | 1 | 2 | 3)
        else if (options[n]) answer(options[n])
      }
      if ((event.key === 'Enter' || event.key === ' ') && target.tagName !== 'BUTTON') {
        if (feedback) {
          event.preventDefault()
          advance(s)
        } else if (isCard && !s.revealed) {
          event.preventDefault()
          set({ ...s, revealed: true })
        }
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  const toolbar = (
    <div className="se-bar">
      <button className="se-exit" onClick={leave}>
        <ArrowLeft size={17} />
        {s.finished ? '返回' : '退出'}
      </button>
      <div>
        {library}
        <span> / </span>
        <b>{header}</b>
      </div>
      {test && !s.finished && total > 0 ? (
        <button className="se-early" onClick={() => setConfirm(true)}>
          交卷
        </button>
      ) : (
        <span className="se-tabular">
          {s.finished ? '已完成' : total ? s.index + 1 + ' / ' + total : '—'}
        </span>
      )}
    </div>
  )

  if (!word || !step)
    return (
      <div className="se-wrap">
        {toolbar}
        <div className="se-sheet se-empty">
          <Flag size={32} />
          <h2>暂无可练习的词条</h2>
          <p>
            {config.mode === 'listen' && !canRead()
              ? '当前浏览器不支持语音播放，请换用其他浏览器或练习模式。'
              : config.mode === 'cloze'
                ? '为单词添加包含原词的例句或搭配后，再来试试语境填空。'
                : config.mode === 'synonym'
                  ? '请选取带有同义表达的单词，或切换练习模式。'
                  : '请先添加单词和中文释义，或调整选词范围。'}
          </p>
          <button className="se-primary" onClick={leave}>
            返回选择
          </button>
        </div>
      </div>
    )

  if (s.finished) {
    const right = s.attempts.filter((a) => a.correct).length
    const skipped = total - s.attempts.length
    const wrong = s.steps.filter((_, i) => !s.attempts[i]?.correct)
    const elapsed = Math.max(0, Math.round((Math.min(s.deadline || Infinity, s.finished) - s.started) / 1000))
    const cards = s.steps.filter((p) => p.mode === 'card').length
    return (
      <div className="se-wrap">
        {toolbar}
        <div className="se-sheet se-result">
          <span className="se-medal">
            <Sparkles size={25} />
          </span>
          <h2>{skipped && test ? '已交卷' : wrong.length ? '本轮完成' : '全部答对！'}</h2>
          <p>
            {library} · {header}
            {cards > 0 ? ' · 含 ' + cards + ' 次词义自评' : ''}
          </p>
          <div className="se-summary">
            <div>
              <b>{Math.round((right * 100) / total)}%</b>
              <span>{cards ? '通过率' : '正确率'}</span>
            </div>
            <div>
              <b>
                {right}/{total}
              </b>
              <span>{cards ? '通过题数' : '答对题数'}</span>
            </div>
            <div>
              <b>{skipped}</b>
              <span>未作答</span>
            </div>
            <div>
              <b>{formatTime(elapsed)}</b>
              <span>本轮用时</span>
            </div>
          </div>
          <div className="se-actions">
            <button className={wrong.length ? 'se-outline' : 'se-primary'} onClick={leave}>
              返回词库
            </button>
            {!!wrong.length && (
              <button className="se-primary" onClick={() => retry(wrong)}>
                <RotateCcw size={16} />
                重练未通过题
              </button>
            )}
          </div>
        </div>
        <h3 className="se-records-title">
          逐题复盘 <small>共 {total} 题</small>
        </h3>
        <section className="se-records">
          {s.steps.map((p, i) => {
            const term = words.get(p.wordId)
            if (!term) return null
            const item = s.attempts[i]
            return (
              <article key={i}>
                {item?.correct ? (
                  <CheckCircle2 size={19} color="#188065" />
                ) : (
                  <CircleX size={19} color="#c3623a" />
                )}
                <div>
                  <strong>{term.word}</strong> <small>{labels[p.mode]}</small>
                  <div>{term.zh}</div>
                  {p.mode === 'synonym' && term.synonym && <small>近义表达 · {term.synonym}</small>}
                  {p.mode === 'cloze' && <small>{term.example || term.collocation}</small>}
                  {!item?.correct && (
                    <p>
                      {!item
                        ? '未作答'
                        : (p.mode === 'card' ? '自评 · ' : '你的答案 · ') + (item.answer || '不会')}
                    </p>
                  )}
                </div>
                {!item?.correct && (
                  <button onClick={() => retry([p])}>
                    <RotateCcw size={14} />
                    重练
                  </button>
                )}
              </article>
            )
          })}
        </section>
      </div>
    )
  }

  const percent = Math.round((s.attempts.length * 100) / total)
  const listen = mode === 'listen'
  const showWord = mode === 'card' || mode === 'meaning'
  const speakButton = (
    <button
      type="button"
      className="se-play"
      title="播放发音"
      aria-label="播放发音"
      onClick={() => speak(word.word)}
    >
      <Volume2 size={20} />
    </button>
  )
  return (
    <section className="se-wrap">
      {toolbar}
      <div className="se-topline">
        <span>
          {study ? '第 ' + step.group + ' 组 · ' : ''}
          {step.repeat ? '再想一次' : study && !isCard ? '随堂练习 · ' + labels[mode] : labels[mode]}
        </span>
        {s.deadline > 0 ? (
          <span className={left < 60 ? 'se-urgent' : ''}>
            <Clock3 size={15} />
            {formatTime(left)} · 第 {s.index + 1} / {total} 题
          </span>
        ) : (
          <span>{percent}%</span>
        )}
      </div>
      <div
        className="se-meter"
        role="progressbar"
        aria-label="本轮进度"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div style={{ width: percent + '%' }} />
      </div>
      {confirm && (
        <div className="se-confirm" role="alertdialog" aria-modal="true" aria-label="提前交卷">
          <b>还有 {total - s.attempts.length} 题未作答，确定交卷吗？</b>
          <div className="se-actions">
            <button className="se-outline" onClick={() => setConfirm(false)}>
              继续答题
            </button>
            <button className="se-primary" onClick={() => finish(s)}>
              确认交卷
            </button>
          </div>
        </div>
      )}
      {!confirm && (
        <div key={s.index} className={'se-sheet se-quiz' + (isCard ? ' se-flash' : '')}>
          <div className="se-question">
            {showWord ? (
              <>
                <div className="se-word">
                  <h1 lang="en">{word.word}</h1>
                  {speakButton}
                </div>
                {word.phonetic && (
                  <span className="se-phonetic">/{word.phonetic.replace(/^\/|\/$/g, '')}/</span>
                )}
              </>
            ) : listen ? (
              <div className="se-audio">
                <button type="button" onClick={() => speak(word.word, slow ? 0.7 : 1)} aria-label="重新播放">
                  <Headphones size={34} />
                </button>
                <button onClick={() => speak(word.word, slow ? 0.7 : 1)}>重新播放</button>
                <button
                  onClick={() => {
                    setSlow(!slow)
                    speak(word.word, slow ? 1 : 0.7)
                  }}
                >
                  {slow ? '0.7× 慢速' : '1× 常速'}
                </button>
              </div>
            ) : mode === 'cloze' ? (
              <>
                <h2 className="se-sentence">{blankSentence(word)}</h2>
                <p>{word.zh}</p>
              </>
            ) : mode === 'synonym' ? (
              <>
                <span className="se-hint">选择意思相近的表达</span>
                <h2 className="se-sentence">{word.synonym}</h2>
              </>
            ) : (
              <h2 className="se-zh">{word.zh}</h2>
            )}
            {noAudio && <p className="se-error">当前设备无法播放发音，请检查英语语音设置。</p>}
          </div>
          {isCard ? (
            <>
              {!s.revealed ? (
                <div className="se-recall">
                  <p>先回忆这个单词的中文意思</p>
                  <button className="se-primary" onClick={() => set({ ...s, revealed: true })}>
                    显示答案 <ArrowRight size={18} />
                  </button>
                </div>
              ) : (
                <div className="se-flip">
                  <WordDetail word={word} />
                  <div className="se-ratings">
                    {ratings.map((r, i) => (
                      <button key={r} onClick={() => answer(r, i as 0 | 1 | 2 | 3)}>
                        <small>{i + 1}</small>
                        {r}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : options.length > 0 ? (
            <div className="se-options">
              {options.map((choice, i) => {
                const marked = feedback
                  ? choice === expected
                    ? 'is-right'
                    : choice === feedback.answer
                      ? 'is-wrong'
                      : ''
                  : ''
                return (
                  <button
                    key={choice}
                    disabled={!!feedback}
                    className={marked}
                    onClick={() => answer(choice)}
                  >
                    <span>{String.fromCharCode(65 + i)}</span>
                    <strong>{choice}</strong>
                    {marked === 'is-right' ? <Check size={18} /> : marked === 'is-wrong' && <X size={18} />}
                  </button>
                )
              })}
            </div>
          ) : (
            !feedback && (
              <form
                className="se-write"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (s.input.trim()) answer(s.input)
                }}
              >
                <input
                  ref={field}
                  value={s.input}
                  onChange={(e) => set({ ...s, input: e.target.value })}
                  autoComplete="off"
                  autoCorrect="off"
                  spellCheck={false}
                  autoCapitalize="none"
                  aria-label="输入英文答案"
                  placeholder={listen ? '写下你听到的单词或短语' : '输入英文单词或短语'}
                />
                <div className="se-actions">
                  <button type="button" className="se-outline" onClick={() => answer('')}>
                    不会
                  </button>
                  <button type="submit" className="se-primary" disabled={!s.input.trim()}>
                    {test ? '确认答案' : '提交答案'}
                    <ArrowRight size={17} />
                  </button>
                </div>
                {listen && (
                  <button type="button" className="se-swap" onClick={useSpelling}>
                    无法播放？改练拼写
                  </button>
                )}
              </form>
            )
          )}
          {feedback && (
            <div className="se-feedback" aria-live="polite">
              <div className={feedback.correct ? 'se-green' : 'se-error'}>
                {feedback.correct ? <CheckCircle2 size={18} /> : <CircleX size={18} />}
                {feedback.correct ? '答对了' : feedback.answer ? '再记一次' : '记住这个词'}
              </div>
              {!feedback.correct && !options.length && feedback.answer && (
                <small>你的答案 · {feedback.answer}</small>
              )}
              <div className="se-word">
                <b>{word.word}</b>
                {speakButton}
              </div>
              <WordDetail word={word} />
              <button className="se-primary" onClick={() => advance(s)}>
                {s.index + 1 === total ? '查看结果' : '下一题'}
                <ArrowRight size={17} />
              </button>
            </div>
          )}
        </div>
      )}
      {!confirm && (
        <p className="se-footer">
          {test
            ? '交卷后查看答案与解析'
            : isCard
              ? s.revealed
                ? '选择最符合实际回忆情况的一项'
                : '翻卡前先尝试独立回忆'
              : '完成本轮后，可逐题回顾和重练'}
        </p>
      )}
    </section>
  )
}
