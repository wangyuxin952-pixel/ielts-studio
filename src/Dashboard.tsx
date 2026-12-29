import { useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  ArrowRight,
  BookMarked,
  CalendarDays,
  Check,
  ChevronRight,
  ChevronLeft,
  Clock3,
  Plus,
  SlidersHorizontal,
  TrendingUp,
  Flame,
  CheckCircle2,
  RefreshCw,
  GraduationCap,
} from 'lucide-react'
import {
  day,
  offset,
  modeNames,
  taskNames,
  taskList,
  libraryNames,
  libraries,
  percent,
  stats,
  type Task,
  type State,
  type Plan,
} from './model'
import { Cover, type LibProps } from './Library'
import { Dialog, Say, taskIcons, Switch } from './ui'
import type { Library } from './types'
import { activeExam } from './exam'
import { Targets, Suggested, StudyInsights } from './StudyInsights'
import { useDailyReady } from './useDailyReady'
import { recommendations } from './recommend'
import london from './london.jpg'
type Props = { owner?: string; p: LibProps; go: (k: string) => void; edit: () => void }
const isBook = (key: Task): key is Library => key === 'system' || key === 'mine'
function days(s: State) {
  const a = new Set<string>()
  for (const w of Object.values(s.mine)) if (!w.removed && w.added) a.add(day(w.added))
  for (const t of s.history) a.add(day(t.at))
  for (const event of s.practice.logs || []) a.add(day(event.at))
  return a
}
function timeOf(s: State, d: string) {
  return Object.entries(s.time).reduce((n, [k, t]) => (k.startsWith(d + ':') ? n + t : n), 0)
}
function duration(t: number) {
  return t >= 3600
    ? Math.floor(t / 3600) + ' 小时 ' + Math.floor((t % 3600) / 60) + ' 分钟'
    : t < 60 && t > 0
      ? '< 1 分钟'
      : Math.floor(t / 60) + ' 分钟'
}
function Week({ s, go }: { s: State; go: (k: string) => void }) {
  const today = day(),
    monday = (new Date().getDay() + 6) % 7
  const dates = Array.from({ length: 7 }, (_, i) => offset(i - monday)),
    active = days(s)
  const n = dates.filter((x) => active.has(x)).length
  return (
    <section className="panel week">
      <div className="row spread">
        <h3>本周学习</h3>
        <button className="icon" aria-label="查看学习数据" onClick={() => go('stats')}>
          <ChevronRight />
        </button>
      </div>
      <div className="days">
        {dates.map((d, i) => (
          <div key={d} className={d === today ? 'current' : ''}>
            <span>{'一二三四五六日'[i]}</span>
            <b className={active.has(d) ? 'active' : ''}>
              {active.has(d) && d !== today ? <Check size={15} /> : Number(d.slice(-2))}
            </b>
          </div>
        ))}
      </div>
      <div className="row spread weeksummary">
        <span>
          <Flame />
          {n} 天学习
        </span>
        <span>
          <Clock3 />
          {duration(dates.reduce((n, d) => n + timeOf(s, d), 0))}
        </span>
      </div>
    </section>
  )
}
export function Dashboard({ p, go, edit, owner }: Props) {
  const ready = useDailyReady(owner || '')
  const { s, books, seen, add, learn, resume, notify } = p,
    today = day(),
    date = new Date()
  const result = { system: stats(books.system, seen.system), mine: stats(books.mine, seen.mine) }
  const tasks = s.plan.order
    .filter((k) => !s.plan.paused.includes(k))
    .map((k) => {
      const label = taskNames[k]
      if (isBook(k)) {
        const r = result[k],
          target = Math.min(
            s.plan[k],
            r.todayNew +
              r.fresh.filter((w) => k === 'mine' || !s.plan.level || s.plan.level === w.level).length
          )
        return {
          k,
          label,
          desc:
            (k === 'system' ? '系统单词库' : '我的单词库') +
            ' · ' +
            r.todayNew +
            ' / ' +
            target +
            ' 词' +
            (r.due.length ? ' · 待复习 ' + r.due.length + ' 词' : ''),
          done: r.todayNew >= target && !r.due.length,
          skip: !target && !r.due.length && !r.todayReview,
          act: () =>
            s.resume[k]
              ? resume(k)
              : r.due.length
                ? p.start(k, 'review', r.due.slice(0, s.plan.group))
                : learn(k),
        }
      }
      return {
        k,
        label,
        done: !!s.practice.logs?.some((l: any) => l.kind === k && day(l.at) === today),
        desc: (
          {
            listening: '完成 1 节听力，复听错题',
            reading: '限时 20 分钟，完成 1 篇阅读',
            speaking: '选一个话题录音并回听',
            writing: '完成一篇作文或段落',
            mock: '完成一次计时训练',
          } as any
        )[k],
        skip: false,
        act: () => go(k),
      }
    })
    .filter((t) => !t.skip)
  const complete = tasks.filter((t) => t.done).length
  const active = libraries
    .filter((k) => s.resume[k] && !s.plan.paused.includes(k))
    .sort((a, b) => s.clocks['r:' + b] - s.clocks['r:' + a])[0]
  const sample = books.system.filter((w) => w.example && w.translation && w.word.length < 17)
  const w = sample[Math.floor(+new Date(today + 'T12:00:00') / 86400000) % sample.length] || books.system[0]
  const hour = date.getHours(),
    salute =
      hour < 5 ? '夜深了' : hour < 11 ? '早上好' : hour < 14 ? '中午好' : hour < 18 ? '下午好' : '晚上好'
  const next = tasks.find((t) => isBook(t.k) && result[t.k].due.length) || tasks.find((t) => !t.done)
  const planOfDay = recommendations(s, tasks, go, !!activeExam(s.practice), ready)
  const suggested = planOfDay.cards[0]
  const has = books.mine.some((m) => m.word.toLowerCase() === w.word)
  return (
    <div className="home">
      <section className="hero" style={{ backgroundImage: 'url(' + london + ')' }}>
        <div className="heroContent">
          <div className="row heroDate">
            <CalendarDays size={16} />
            {date.toLocaleDateString('zh-CN', { month: 'long', day: 'numeric' }) +
              ' · ' +
              date.toLocaleDateString('zh-CN', { weekday: 'long' })}
          </div>
          <h1>
            {salute}
            {s.plan.name ? '，' : ''}
            <em>{s.plan.name}</em>
          </h1>
          <p>
            {tasks.length
              ? next
                ? '今天还有 ' + (tasks.length - complete) + ' 项学习任务，按自己的节奏来。'
                : '今日计划已完成，看看这周的进步吧。'
              : '今天自由安排，选一项感兴趣的练习吧。'}
          </p>
          <button
            className="primary"
            onClick={() =>
              suggested
                ? suggested.act()
                : active
                  ? resume(active)
                  : next
                    ? next.act()
                    : go(tasks.length ? 'stats' : 'words')
            }
          >
            {suggested
              ? suggested.name
              : active
                ? '继续学习'
                : next
                  ? '开始学习'
                  : tasks.length
                    ? '查看学习报告'
                    : '进入词库'}
            <ArrowRight />
          </button>
        </div>
      </section>
      <Suggested plan={s.plan} planOfDay={planOfDay} edit={edit} />
      <div className="dashgrid">
        <div>
          <div className="row spread section">
            <h2>我的词库</h2>
            <button className="link" onClick={() => go('words')}>
              全部词汇
              <ChevronRight />
            </button>
          </div>
          <div className="decks">
            {libraries.map((k) => {
              const r = result[k],
                n = books[k].length,
                c = r.studied.length,
                empty = k === 'mine' && !n
              return (
                <section className={'panel deck ' + k} key={k}>
                  <button
                    className="decktitle row"
                    onClick={() => {
                      p.setLib(k)
                      go('words')
                    }}
                  >
                    <Cover lib={k} />
                    <div>
                      <h3>{libraryNames[k]}</h3>
                      <small>{k === 'mine' ? '个人生词与短语' : '雅思学术类 · 5 级'}</small>
                    </div>
                    <ChevronRight size={17} />
                  </button>
                  <div className="row spread deckcount">
                    <span>
                      已学 <b>{c}</b> / {n.toLocaleString()}
                    </span>
                    <span>
                      待复习 <b>{r.due.length}</b>
                    </span>
                  </div>
                  <div className="bar">
                    <i style={{ width: percent(c, n) + '%' }} />
                  </div>
                  <div className="row deckaction">
                    <button onClick={() => (empty ? add({}) : s.resume[k] ? resume(k) : learn(k))}>
                      {empty ? <Plus /> : null}
                      {empty ? '添加第一个单词' : s.resume[k] ? '继续学习' : '学习新词'}
                    </button>
                    {!empty && (
                      <button
                        className="icon"
                        aria-label={k === 'system' ? '复习系统单词' : '添加个人单词'}
                        title={k === 'system' ? '复习系统单词' : '添加个人单词'}
                        onClick={() =>
                          k === 'mine'
                            ? add({})
                            : r.due.length || c
                              ? p.start(
                                  k,
                                  'review',
                                  (r.due.length ? r.due : r.studied).slice(0, s.plan.group)
                                )
                              : notify('先学习一组新词，复习任务会自动出现。')
                        }
                      >
                        {k === 'system' ? <RefreshCw /> : <Plus />}
                      </button>
                    )}
                  </div>
                </section>
              )
            })}
          </div>
          <div className="row spread section gapTop">
            <h2>
              今日计划{' '}
              <span className="counter">
                {complete} / {tasks.length}
              </span>
            </h2>
            <button className="link" onClick={edit}>
              <SlidersHorizontal />
              调整计划
            </button>
          </div>
          <section className="panel taskbox">
            {tasks.map((t) => {
              const Icon = taskIcons[t.k]
              return (
                <button key={t.k} onClick={t.act} className={'task row ' + (t.done ? 'done' : '')}>
                  <span className={'tile ' + t.k}>
                    <Icon />
                  </span>
                  <span className="taskname">
                    {t.label}
                    <small>{t.desc}</small>
                  </span>
                  {t.done ? (
                    <span className="row">
                      <CheckCircle2 size={16} />
                      已完成
                    </span>
                  ) : (
                    <span className="row">
                      开始 <ChevronRight size={16} />
                    </span>
                  )}
                </button>
              )
            })}
            {!tasks.length && (
              <button className="blank" onClick={edit}>
                选择想练的项目，安排今天的计划
              </button>
            )}
          </section>
        </div>
        <aside className="rightCol">
          <Week s={s} go={go} />
          <section className="panel daily">
            <div className="row spread">
              <h3>每日一词</h3>
              <button
                className={'icon ' + (has ? 'saved' : '')}
                aria-label="收藏每日一词"
                title="加入我的单词库"
                onClick={() => add({ word: w.word, source: '每日一词' })}
              >
                <BookMarked />
              </button>
            </div>
            <div className="row dailyTerm">
              <h2 className="english">{w.word}</h2>
              <Say word={w.word} notify={notify} />
            </div>
            {w.phonetic && <small>/{w.phonetic}/</small>}
            <div className="definition">{w.zh}</div>
            <div className="dailySample">
              {w.example}
              <small>{w.translation}</small>
            </div>
            <button
              className="link"
              onClick={() => p.start('system', 'practice', [w], w.example ? 'cloze' : 'meaning')}
            >
              练习这个词 <ArrowRight />
            </button>
          </section>
          <button className="panel statlink row" onClick={() => go('stats')}>
            <TrendingUp />
            查看学习报告
            <ChevronRight />
          </button>
        </aside>
      </div>
    </div>
  )
}
export function PlanDialog({
  initial,
  save,
  close,
}: {
  initial: Plan
  save: (v: Plan) => void
  close: () => void
}) {
  const [plan, change] = useState(initial)
  const patch = (v: Partial<Plan>) => change({ ...plan, ...v })
  function move(i: number, d: number) {
    const order = plan.order.slice()
    order.splice(i + d, 0, ...order.splice(i, 1))
    patch({ order })
  }
  return (
    <Dialog title="调整学习计划" close={close}>
      <div className="fields">
        {libraries.map((k) => (
          <label key={k} className="field">
            {libraryNames[k]} · 每日新词
            <input
              type="number"
              min={0}
              max={200}
              value={plan[k]}
              onChange={(e) => patch({ [k]: Math.max(0, Math.min(200, Math.trunc(+e.target.value))) })}
            />
          </label>
        ))}
        <label className="field">
          每组词数
          <select value={plan.group} onChange={(e) => patch({ group: +e.target.value })}>
            {[5, 10, 15, 20].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label className="field">
          系统词库起点
          <select value={plan.level} onChange={(e) => patch({ level: +e.target.value })}>
            <option value="0">按常用程度依次学习</option>
            {[1, 2, 3, 4, 5].map((x) => (
              <option value={x} key={x}>
                只学 Level {x}
              </option>
            ))}
          </select>
        </label>
      </div>
      <Targets plan={plan} patch={patch} />
      <p className="hint">勾选要保留的每日任务，用箭头调整顺序。没有可学新词时会自动隐藏对应任务。</p>
      {plan.order.map((k, i) => (
        <div className="row spread order" key={k}>
          <label className="row">
            <input
              type="checkbox"
              checked={!plan.paused.includes(k)}
              onChange={(e) =>
                patch({ paused: e.target.checked ? plan.paused.filter((t) => t !== k) : [...plan.paused, k] })
              }
            />
            {taskNames[k]}
          </label>
          <div className="row">
            <button className="icon" aria-label="上移" disabled={!i} onClick={() => move(i, -1)}>
              <ArrowUp />
            </button>
            <button
              className="icon"
              aria-label="下移"
              disabled={i === taskList.length - 1}
              onClick={() => move(i, 1)}
            >
              <ArrowDown />
            </button>
          </div>
        </div>
      ))}
      <div className="actions">
        <button className="sub" onClick={close}>
          取消
        </button>
        <button className="primary" onClick={() => save(plan)}>
          保存计划
        </button>
      </div>
    </Dialog>
  )
}
export function Statistics({ p, edit }: Props) {
  const { s, books, seen } = p
  const lib = p.lib,
    change = p.setLib
  const [period, span] = useState(7),
    [month, setMonth] = useState(0),
    [chosen, select] = useState(day())
  const start = offset(1 - period),
    active = days(s)
  const hist = s.history.filter((a) => a.library === lib && day(a.at) >= start)
  const total = stats(books[lib], seen[lib])
  const first = new Set(),
    retained = hist.filter((a) => {
      if (day(a.at) === day(seen[lib][a.wordId]?.first) || first.has(a.wordId)) return false
      first.add(a.wordId)
      return true
    })
  const accuracy = (list: typeof hist) =>
    list.length ? percent(list.filter((a) => a.correct).length, list.length) + '%' : '—'
  const monthDate = new Date()
  monthDate.setDate(1)
  monthDate.setMonth(monthDate.getMonth() + month)
  const monthDays = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0).getDate()
  const logs: any[] = s.practice.logs || []
  const data = Object.entries(modeNames)
    .slice(0, -1)
    .map(([key, name]) => ({ name, a: hist.filter((a) => a.mode === key) }))
  const lowest = data
    .filter((x) => x.a.length)
    .sort((a, b) => parseInt(accuracy(a.a)) - parseInt(accuracy(b.a)))[0]
  return (
    <>
      <div className="pagehead row spread">
        <h1>学习中心</h1>
        <button className="sub" onClick={edit}>
          <SlidersHorizontal />
          调整计划
        </button>
      </div>
      <StudyInsights s={s} />
      <h2>词汇学习</h2>
      <div className="row spread wrap">
        <Switch lib={lib} change={change} />
        <select aria-label="统计时间" value={period} onChange={(e) => span(+e.target.value)}>
          {[1, 7, 30].map((n) => (
            <option key={n} value={n}>
              {n === 1 ? '今天' : '近 ' + n + ' 天'}
            </option>
          ))}
        </select>
      </div>
      <section className="panel statsbox">
        <div className="numbers">
          {[
            [total.studied.filter((w) => day(seen[lib][w.id].first) >= start).length, '初学词数'],
            [hist.length, '答题次数'],
            [accuracy(hist), '答对 / 自评认识'],
            [accuracy(retained), '隔日首次答对率'],
          ].map(([n, title]) => (
            <div key={title}>
              <strong>{n}</strong>
              {title}
            </div>
          ))}
        </div>
      </section>
      <div className="dashgrid">
        <div>
          <section className="panel inset">
            <h3>{libraryNames[lib]} · 能力分析</h3>
            {data.map(({ name, a }) => (
              <div key={name} className="metric">
                <span>{name}</span>
                <div className="bar">
                  <i style={{ width: a.length ? accuracy(a) : '0%' }} />
                </div>
                <span>{accuracy(a)}</span>
              </div>
            ))}
            <p className="hint">
              {lowest
                ? '这段时间「' + lowest.name + '」的答对率最低。建议重练错词，再用新题检查。'
                : '完成单词练习后，将根据答题情况推荐复习重点。'}{' '}
              回忆词义采用自评，其余题型按实际作答计算。
            </p>
            <button
              className="link"
              onClick={() => {
                p.setup('practice', 'mixed')
              }}
            >
              开始混合练习 <ArrowRight />
            </button>
          </section>
          <section className="panel inset">
            <h3>专项学习记录</h3>
            {logs
              .filter((l) => day(l.at) >= start)
              .slice(0, 25)
              .map((l) => (
                <div className="report" key={l.at}>
                  {l.title}
                  <small>
                    {day(l.at)} {l.total ? l.score + ' / ' + l.total : ''}
                  </small>
                </div>
              ))}
            {!logs.some((l) => day(l.at) >= start) && <p className="hint">这段时间还没有听说读写记录。</p>}
          </section>
        </div>
        <aside className="rightCol">
          <section className="panel inset">
            <div className="row spread">
              <button className="icon" aria-label="上月" onClick={() => setMonth(month - 1)}>
                <ChevronLeft />
              </button>
              <h3>{monthDate.toLocaleDateString('zh-CN', { year: 'numeric', month: 'long' })}</h3>
              <button
                className="icon"
                aria-label="下月"
                disabled={!month}
                onClick={() => setMonth(month + 1)}
              >
                <ChevronRight />
              </button>
            </div>
            <div className="calendar">
              {'一二三四五六日'.split('').map((d) => (
                <span key={d}>{d}</span>
              ))}
              {Array.from({ length: (monthDate.getDay() + 6) % 7 }, (_, i) => (
                <span key={i} />
              ))}
              {Array.from({ length: monthDays }, (_, i) => {
                const d = offset(i, +monthDate)
                return (
                  <button
                    key={d}
                    className={(active.has(d) ? 'active ' : '') + (d === chosen ? 'current' : '')}
                    onClick={() => select(d)}
                  >
                    {i + 1}
                  </button>
                )
              })}
            </div>
            <div className="dailySample">
              {chosen}
              <small>
                {s.history.filter((a) => day(a.at) === chosen).length} 次答题 · {duration(timeOf(s, chosen))}
              </small>
            </div>
          </section>
          <section className="panel inset">
            <h3 className="row">
              <GraduationCap />
              本周小结
            </h3>
            <p>
              近 7 天学习 {Array.from(active).filter((d) => d >= offset(-6)).length} 天，新增{' '}
              {books.mine.filter((w) => day(w.added) >= offset(-6)).length} 个个人词条。
            </p>
            <div className="hint">
              两库共 {libraries.reduce((n, k) => n + stats(books[k], seen[k]).due.length, 0)}{' '}
              个到期词。复习时优先练上次没答对的题型。
            </div>
          </section>
        </aside>
      </div>
    </>
  )
}
