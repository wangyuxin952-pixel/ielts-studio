import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Check, Clock3, BookOpen, Headphones, PenLine, ChevronRight } from 'lucide-react'
import { paperFile } from './pdfFiles'
import { SoundCheck, audioCount } from './PaperAudio'
import PaperReading from './PaperReading'
import PaperOral from './PaperOral'
import { Dialog } from './ui'
import { uid } from './model'
import {
  attemptKey,
  type PaperAttempt,
  type PaperContext,
  type PaperProps,
  type PracticeData,
} from './papers'
import {
  activeExam,
  changeExam,
  currentPart,
  examMaterial,
  examResults,
  examSets,
  startExam,
  type ExamRun,
  type ExamSet,
  type ExamResult,
} from './exam'
import './exam.css'

type Props = { p: PaperContext; changePractice: (make: (data: PracticeData) => PracticeData) => void }
const parts = ['听力', '阅读', '写作 Task 1', '写作 Task 2']
const format = (seconds: number) =>
  [Math.floor(seconds / 60), seconds % 60].map((n) => String(n).padStart(2, '0')).join(':')

function Clock({ deadline }: { deadline: number }) {
  const [now, tick] = useState(Date.now)
  useEffect(() => {
    const update = () => tick(Date.now())
    const timer = window.setInterval(update, 1000)
    document.addEventListener('visibilitychange', update)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', update)
    }
  }, [])
  const left = Math.max(0, Math.ceil((deadline - now) / 1000))
  return (
    <b role="timer" aria-label="本阶段剩余时间" className={'exam-clock' + (left < 300 ? ' ending' : '')}>
      <Clock3 />
      {format(left)}
    </b>
  )
}

function Sitting({ p, changePractice, run }: Props & { run: ExamRun }) {
  const [ask, confirm] = useState(false)
  const heading = useRef<HTMLDivElement>(null)
  const index = currentPart(run)
  const attempt = run.drafts[index]
  const paper = examSets.find((s) => s.id === run.setId)!.parts[index]
  const writing = run.stage === 'writing'
  useEffect(() => {
    heading.current?.scrollIntoView({ block: 'start' })
  }, [run.stage])
  function act(action: Parameters<typeof changeExam>[2]) {
    const now = Date.now()
    changePractice((data) => changeExam(data, attempt.id, action, now))
  }
  const props: PaperProps = {
    p,
    paper,
    attempt,
    exam: true,
    history: [],
    patch: (values) => act({ type: 'save', values }),
    finish: (values) => act({ type: 'submit', values }),
  }
  const empty = run.drafts
    .slice(2)
    .filter((d) => !d.values.draft?.trim())
    .map((d) => parts[run.drafts.indexOf(d)])
  return (
    <div className="exam-room">
      <div className="exam-bar pr-row" ref={heading}>
        <div>
          <small>{run.title} · 连续模考</small>
          <h3>{writing ? '3 / 3 · 写作' : index === 0 ? '1 / 3 · 听力' : '2 / 3 · 阅读'}</h3>
        </div>
        <Clock key={run.deadline} deadline={run.deadline} />
      </div>
      {writing ? (
        <div className="pr-row">
          <div className="pr-tabs">
            {([1, 2] as const).map((task) => (
              <button
                key={task}
                className={task === run.task ? 'selected' : ''}
                aria-pressed={task === run.task}
                onClick={() => act({ type: 'task', task })}
              >
                Task {task}
                {run.drafts[task + 1].values.draft?.trim() ? ' · 已写' : ''}
              </button>
            ))}
          </div>
          <small>两篇共用 60 分钟，切换任务会保留草稿。</small>
          <button type="button" className="pr-primary" onClick={() => confirm(true)}>
            提交整套模考
          </button>
        </div>
      ) : (
        <small>
          已自动保存。{index === 0 ? '点击播放听力，交卷或到时自动进入阅读。' : '交卷或到时自动进入写作。'}
          离开页面不会暂停计时。
        </small>
      )}
      {writing ? <PaperOral key={attempt.id} {...props} /> : <PaperReading key={attempt.id} {...props} />}
      {ask && (
        <Dialog title="提交整套模考？" close={() => confirm(false)}>
          <div className="exam-room">
            <p>
              {empty.length ? empty.join('、') + ' 还没有正文。' : ''}
              提交后不可修改本次作答，可分项查看成绩和复盘。
            </p>
            <div className="pr-actions">
              <button onClick={() => confirm(false)}>继续检查</button>
              <button className="pr-primary" onClick={() => act({ type: 'submit' })}>
                确认提交整套
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  )
}

async function material(owner: string, set: ExamSet) {
  const [book, key] = await Promise.all([paperFile(owner, set.doc), paperFile(owner, set.doc + 'key')])
  return examMaterial(set, book, key)
}

function Preparation({ p, changePractice, set }: Props & { set: ExamSet }) {
  const [state, check] = useState<ReturnType<typeof examMaterial>>()
  const [ready, setReady] = useState(false)
  const [checking, wait] = useState(false)
  const [error, warn] = useState('')
  const live = useRef(false)
  useEffect(() => {
    let revision = 0
    live.current = true
    function refresh() {
      const turn = ++revision
      check(undefined)
      warn('')
      material(p.userKey, set)
        .then((result) => {
          if (turn === revision) check(result)
        })
        .catch(() => {
          if (turn === revision) warn('暂时无法读取本机资料，请检查浏览器存储权限。')
        })
    }
    refresh()
    window.addEventListener('paperfiles', refresh)
    return () => {
      revision++
      live.current = false
      window.removeEventListener('paperfiles', refresh)
    }
  }, [p.userKey, set])
  const allowed = ready && state?.ready && state.answers && !checking
  async function begin() {
    if (!allowed) return
    wait(true)
    warn('')
    try {
      const [fresh, tracks] = await Promise.all([
        material(p.userKey, set),
        audioCount(p.userKey, set.parts[0]),
      ])
      if (!live.current) return
      check(fresh)
      if (!fresh.ready || !fresh.answers || !tracks) {
        if (!tracks) setReady(false)
        warn('本机资料已变化，请重新检查题册、答案和录音。')
        return
      }
      const id = uid(),
        now = Date.now()
      changePractice((data) => startExam(data, set.id, id, now))
    } catch {
      warn('本机资料检查失败，请重新导入后再试。')
    } finally {
      if (live.current) wait(false)
    }
  }
  return (
    <>
      <div className="exam-checks">
        {(['完整题册', '可判分答案', '录音试听'] as const).map((label, i) => {
          const ok = [state?.ready, state?.answers, ready][i]
          return (
            <span key={label} data-ready={!!ok}>
              {ok && <Check />}
              {label} · {ok ? '就绪' : i === 2 ? '待试听' : state ? '待导入' : '检查中'}
            </span>
          )
        })}
      </div>
      {state && (!state.ready || !state.answers) && (
        <p>
          请在 <a href="#materials">资料中心</a> 导入剑桥 {set.doc.slice(1)}{' '}
          个人资料包。题册和答案须与当前版本匹配。
        </p>
      )}
      <SoundCheck key={set.id} owner={p.userKey} paper={set.parts[0]} onReady={setReady} />
      {error && (
        <p role="alert" className="exam-error">
          {error}
        </p>
      )}
      <div className="pr-row">
        <small>开始后连续计时，离开和刷新均不暂停。全部交卷后开放复盘。</small>
        <button disabled={!allowed} className="pr-primary" onClick={() => void begin()}>
          {checking ? '正在检查…' : '开始连续模考'}
          <ChevronRight />
        </button>
      </div>
    </>
  )
}

function Result({ result, data }: { result: ExamResult; data: PracticeData }) {
  return (
    <section className="pr-panel">
      <div className="pr-row">
        <h3>{result.title} · 已交卷</h3>
        <small>
          {new Date(result.done).toLocaleString('zh-CN')} · 用时{' '}
          {format(Math.max(0, Math.round((result.done - result.started) / 1000)))}
        </small>
      </div>
      <div className="exam-results">
        {result.attempts.map((id, i) => {
          const attempt: PaperAttempt | undefined = data[attemptKey(id)]
          if (!attempt) return <small key={id}>{parts[i]} · 记录待同步</small>
          const status =
            i >= 2
              ? attempt.values.draft?.trim()
                ? '查看作文'
                : '未作答'
              : attempt.score != null
                ? attempt.score + ' / ' + attempt.total + ' 题'
                : '待核对'
          return (
            <a
              href={'#' + (i === 0 ? 'listening' : i === 1 ? 'reading' : 'writing') + '/papers/try-' + id}
              key={id}
            >
              <b>{parts[i]}</b>
              <span>
                {status} · 复盘 <ChevronRight />
              </span>
            </a>
          )
        })}
      </div>
      <small>
        听力与阅读按题计分，写作请分篇复盘。口语可{' '}
        <a href={'#speaking/papers/start-' + result.setId + '-s1'}>另行练习</a>。
      </small>
    </section>
  )
}

export default function ExamRoom({ children, ...props }: Props & { children: ReactNode }) {
  const { p } = props
  const [short, toggle] = useState(false)
  const [id, select] = useState(examSets.find((s) => !s.missing.length)!.id)
  const [showAll, expand] = useState(false)
  const set = examSets.find((s) => s.id === id)!
  const run = activeExam(p.data)
  const history = examResults(p.data)
  if (run) return <Sitting key={p.userKey + run.id} {...props} run={run} />
  return (
    <>
      <div className="pr-tabs">
        <button aria-pressed={!short} className={!short ? 'selected' : ''} onClick={() => toggle(false)}>
          真题连续模考
        </button>
        <button aria-pressed={short} className={short ? 'selected' : ''} onClick={() => toggle(true)}>
          8 分钟小测
        </button>
      </div>
      {short ? (
        children
      ) : (
        <>
          {!!history.length && <Result result={history[0]} data={p.data} />}
          <section className="pr-panel">
            <div className="pr-row">
              <h2>学术类 · 150 分钟</h2>
              <select aria-label="模考试卷" value={id} onChange={(e) => select(e.target.value)}>
                {examSets.map((s) => (
                  <option key={s.id} value={s.id} disabled={!!s.missing.length}>
                    {s.title}
                    {s.missing.length ? ' · ' + s.missing.join('、') + '缺页' : ''}
                  </option>
                ))}
              </select>
            </div>
            <div className="exam-route">
              <div>
                <Headphones />
                <b>听力</b>
                <span>40 题 · 30 分钟</span>
              </div>
              <div>
                <BookOpen />
                <b>阅读</b>
                <span>40 题 · 60 分钟</span>
              </div>
              <div>
                <PenLine />
                <b>写作</b>
                <span>两篇共 60 分钟</span>
              </div>
            </div>
            <p>选择同一套试卷完成三项训练。缺页套题仍可分项练习，口语单独练习。</p>
            <Preparation key={p.userKey + set.id} {...props} set={set} />
          </section>
          {history.length > 1 && (
            <>
              <button type="button" aria-expanded={showAll} onClick={() => expand(!showAll)}>
                {showAll ? '收起历史模考' : '查看其余 ' + (history.length - 1) + ' 次模考'}
              </button>
              {showAll &&
                history.slice(1).map((result) => <Result key={result.id} result={result} data={p.data} />)}
            </>
          )}
        </>
      )}
    </>
  )
}
