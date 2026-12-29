import { useState } from 'react'
import { ArrowRight, BookOpen, Headphones, ArrowLeft, Timer, SlidersHorizontal } from 'lucide-react'
import {
  dailyPick,
  reservedSets,
  reserves,
  camListening,
  sectionIds,
  type DailyChoice,
  type Subject,
} from './dailyPlan'
import { useDailyReady } from './useDailyReady'
import { entries, unitFor, partName } from './dailyBank'
import { attemptsOf, attemptKey, type Paper, type PaperContext, type PaperAttempt } from './papers'
import { day, uid } from './model'
import { observations, mistakes, findPaper } from './review'
import { DailyAudioCheck } from './DailyAudio'
import { PartCheck } from './PaperAudio'
import { timing } from './dailyTimings'
import './daily.css'

function detail(x: DailyChoice) {
  const u = unitFor(x.paper.id)
  const source = u
    ? '原创仿真 · 第 ' + u.set + ' 套'
    : x.origin === '剑桥真题'
      ? '剑桥 ' + x.paper.doc.slice(1) + ' 真题 · Test ' + x.paper.id.split('-')[1]
      : x.origin
  return (
    source +
    ' · ' +
    (x.paper.kind === 'reading' ? 'Passage ' : 'Part ') +
    x.part +
    ' · ' +
    x.ids.length +
    ' 题'
  )
}
function go(url: string) {
  location.hash = url
}
export function DailyHub({ p, kind }: { p: PaperContext; kind: Subject }) {
  const reading = kind === 'reading'
  const files = useDailyReady(p.userKey)
  const { selected, reason, pool } = dailyPick(p.data, kind, files)
  const [part, setPart] = useState(''),
    [source, setSource] = useState(''),
    [type, setType] = useState('')
  const open = attemptsOf(p.data).filter((a) => !a.done && !a.examId && findPaper(a.paperId)?.kind === kind)
  const resume = open.find((a) => a.deadline) || open[0]
  const due = mistakes(observations(p.data)).filter((m) => m.kind === kind && !m.mastered && m.due <= day())
  const reserved = reserves(p.data)
  const visible = pool.filter(
    (x) =>
      (!part || x.part === +part) &&
      (!source || source === x.origin) &&
      (!type || x.paper.skills?.includes(type) || x.skills.includes(type))
  )
  const groups = [...new Set(pool.flatMap((x) => x.paper.skills || x.skills))]
  const Icon = reading ? BookOpen : Headphones
  const [paper, setPaper] = useState(camListening[0]?.id)
  const current = camListening.find((x) => x.id === paper)!
  const start = (x: DailyChoice) => go(x.url)
  return (
    <div className="ps-stack dh-home">
      {resume ? (
        <section className="pr-panel dh-pick">
          <small>
            继续上次的{reading ? '阅读' : '听力'} · {resume.deadline ? '计时中' : '已保存'}
          </small>
          <h2>
            {findPaper(resume.paperId)?.title}
            {resume.section ? ' · Part ' + resume.section : ''}
          </h2>
          <div>
            <button className="pr-primary" onClick={() => go(kind + '/papers/try-' + resume.id)}>
              继续作答 <ArrowRight />
            </button>
          </div>
        </section>
      ) : due.length ? (
        <section className="pr-panel dh-pick">
          <small>今日推荐 · 先复盘</small>
          <h2>
            {due.length} 道{reading ? '阅读' : '听力'}错题到期
          </h2>
          <p>从{due[0].skill}开始，先独立重做，再对照原文。</p>
          <div>
            <button className="pr-primary" onClick={() => go('notes/wrong/due/' + kind)}>
              重练到期错题 <ArrowRight />
            </button>
          </div>
        </section>
      ) : (
        selected && (
          <section className="pr-panel dh-pick">
            <div className="pr-row">
              <strong>
                <Icon /> 今日推荐
              </strong>
              <small>{reason}</small>
            </div>
            <div>
              <small>{detail(selected)}</small>
              <h2>{selected.paper.title}</h2>
              <p>
                {selected.paper.topic}　·　
                {reading
                  ? '约 20 分钟'
                  : selected.paper.doc === 'original'
                    ? '合成录音 · 限时播放一次'
                    : '本机配套录音'}
              </p>
            </div>
            <div className="pr-row">
              <div className="pr-actions">
                {(selected.paper.skills || selected.skills).map((s) => (
                  <span className="pr-tag" key={s}>
                    {s}
                  </span>
                ))}
              </div>
              <button className="pr-primary" onClick={() => start(selected)}>
                开始{reading ? '阅读' : '听力'} <ArrowRight />
              </button>
            </div>
          </section>
        )
      )}
      <section className="pr-panel dh-library">
        <div className="pr-row">
          <h2>{reading ? '分篇阅读' : '分节听力'}</h2>
          <small>
            {pool.filter((x) => !x.seen).length} 组未做 · 共 {pool.length} 组
          </small>
        </div>
        <div className="pr-actions">
          <select aria-label="练习来源" value={source} onChange={(e) => setSource(e.target.value)}>
            <option value="">全部来源</option>
            {[...new Set(pool.map((x) => x.origin))].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <select aria-label="篇章或节" value={part} onChange={(e) => setPart(e.target.value)}>
            <option value="">{reading ? '全部篇章' : '全部小节'}</option>
            {(reading ? [1, 2, 3] : [1, 2, 3, 4]).map((n) => (
              <option key={n} value={n}>
                {reading ? 'Passage ' : 'Part '}
                {n}
              </option>
            ))}
          </select>
          <select aria-label="仿真练习题型" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">全部题型</option>
            {groups.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
        <div className="dh-shelf">
          {visible.map((x) => (
            <button className="dh-line" key={x.url} onClick={() => start(x)}>
              <span>
                <small>{detail(x)}</small>
                <b>{x.paper.title}</b>
                <small>{(x.paper.skills || x.skills).join(' · ')}</small>
              </span>
              <span>
                {x.seen ? '练过' : '未做'} <ArrowRight />
              </span>
            </button>
          ))}
          {!visible.length && <p>没有匹配的练习。可更换筛选条件或检查本机资料。</p>}
        </div>
        <details className="dh-settings">
          <summary>
            <SlidersHorizontal /> 真题来源与模考留卷
          </summary>
          <p>
            已导入题册和判分资料的完整分篇、已确认音轨的整节会参加推荐。勾选的套题留给模考，仍可在真题库打开。
          </p>
          <div className="pr-actions">
            {reservedSets.map((s) => (
              <label key={s.id}>
                <input
                  type="checkbox"
                  checked={reserved.includes(s.id)}
                  onChange={(e) =>
                    p.save({
                      reservedPapers: e.target.checked
                        ? [...reserved, s.id]
                        : reserved.filter((n) => n !== s.id),
                    })
                  }
                />
                {s.title}
              </label>
            ))}
          </div>
          {!reading && (
            <div className="pr-actions">
              <select aria-label="配置听力真题" value={paper} onChange={(e) => setPaper(e.target.value)}>
                {camListening.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.title}
                  </option>
                ))}
              </select>
              <button className="pr-small" onClick={() => go('listening/papers/start-' + current.id)}>
                导入音频与分节
              </button>
            </div>
          )}
          <a href={'#' + kind + '/papers'}>
            打开真题库，导入或查看资料 <ArrowRight />
          </a>
        </details>
      </section>
    </div>
  )
}

export function DailySetup({ p, paper, mode }: { p: PaperContext; paper: Paper; mode?: string }) {
  const u = unitFor(paper.id),
    reading = paper.kind === 'reading'
  const [seconds, setSeconds] = useState(0)
  const initial = mode?.match(/^g(\d+)$/)
  const [g, choose] = useState(initial ? Number(initial[1]) : -1)
  const part = Number(mode?.match(/^p([1-4])$/)?.[1])
  const current = u?.groups[g]
  const ids = u
    ? entries(u)
        .filter((e) => !current || e.index === g)
        .map((e) => e.n)
    : sectionIds(paper, part)
  const pending = attemptsOf(p.data).find(
    (a) => a.paperId === paper.id && !a.retry && !a.done && !a.examId && a.questionIds?.join() === ids.join()
  )
  const link = (a: PaperAttempt) => go(paper.kind + '/papers/try-' + a.id)
  const ready = ids.length > 0 && (reading || seconds > 0)
  const start = (mode: PaperAttempt['mode']) => {
    if (pending) return link(pending)
    if (!ready) return
    const started = Date.now()
    const a: PaperAttempt = {
      id: uid(),
      paperId: paper.id,
      started,
      questionIds: ids,
      section: u ? undefined : part,
      mode,
      daily: true,
      values: {},
      deadline: mode === 'timed' ? started + (reading ? 1200 : seconds + 60) * 1000 : undefined,
    }
    p.save({ [attemptKey(a.id)]: a })
    link(a)
  }
  return (
    <section className="pr-panel dh-setup">
      <div className="pr-row">
        <button className="ps-flat" onClick={() => go(paper.kind)}>
          <ArrowLeft /> 日常训练
        </button>
        <span className="pr-tag">
          {u ? '原创仿真题 · 第 ' + u.set + ' 套 · ' + partName(u) : '剑桥真题 · Part ' + part}
        </span>
      </div>
      <h2>{paper.title}</h2>
      <p>
        {u?.topic || paper.topic} · {ids.length} 题
        {reading
          ? ' · ' + u?.lines.join(' ').split(/\s+/).length + ' 词'
          : u
            ? ' · 合成录音 · ' + [...new Set(timing[u.id]?.voices)].join(' / ')
            : ' · 本机录音'}
      </p>
      {u && (
        <div className="pr-tabs">
          <button className={!current ? 'selected' : ''} onClick={() => choose(-1)}>
            {reading ? '整篇' : '整节'}
          </button>
          {u.groups.map((x, i) => (
            <button key={i} className={current === x ? 'selected' : ''} onClick={() => choose(i)}>
              {x.type} · {x.qs.length} 题
            </button>
          ))}
        </div>
      )}
      {!reading &&
        (u ? (
          <DailyAudioCheck unit={u} onReady={setSeconds} />
        ) : ids.length > 0 ? (
          <PartCheck owner={p.userKey} paper={paper} section={part} onReady={setSeconds} />
        ) : (
          <p>本节题目不全，请选择其他小节。</p>
        ))}
      {pending ? (
        <button className="pr-primary" onClick={() => link(pending)}>
          继续作答
        </button>
      ) : (
        <>
          {!current && (
            <div className="dh-mode">
              <div>
                <h3>
                  <Timer /> 限时训练
                </h3>
                <p>
                  {reading
                    ? '建议用时 20 分钟。计时期间可标记题目、划出原文重点。'
                    : '预读 30 秒，录音播放一次，最后留 30 秒检查。'}
                  离开页面仍计时，到时自动交卷。
                </p>
              </div>
              <button disabled={!ready} className="pr-primary" onClick={() => start('timed')}>
                {reading ? '开始限时 · 20 分钟' : '开始限时听力'}
              </button>
            </div>
          )}
          <div className="dh-mode">
            <div>
              <h3>{current ? '题型专项' : '自由练习'}</h3>
              <p>不限时{!reading ? '，可反复听完整录音、调整语速' : ''}。单独记录，不计入限时首答正确率。</p>
            </div>
            <button disabled={!ready} onClick={() => start('study')}>
              {current ? '开始专项' : '自由练习'}
            </button>
          </div>
        </>
      )}
    </section>
  )
}
