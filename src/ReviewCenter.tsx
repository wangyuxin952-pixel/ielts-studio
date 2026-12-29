import { useState, type ReactNode } from 'react'
import { ArrowRight, CheckCircle2, RotateCcw } from 'lucide-react'
import { day, uid } from './model'
import { attemptKey, attemptsOf, isBook, type PaperContext, type PaperAttempt } from './papers'
import { kindLabel, retryIds, findPaper, statusOf, type Mistake } from './review'

function Filter({
  label,
  values,
  value,
  choose,
}: {
  label: string
  values: string[]
  value: string
  choose: (s: string) => void
}) {
  return (
    <select aria-label={label} value={value} onChange={(e) => choose(e.target.value)}>
      <option value="">{label}</option>
      {[...new Set(values.filter(Boolean))].map((v) => (
        <option key={v}>{v}</option>
      ))}
    </select>
  )
}
const label = (x: Mistake) =>
  x.paper ? (isBook(x.paper.doc) ? '剑桥 ' + x.paper.doc.slice(1) : x.paper.source) : '日常训练'
const name = (x: Mistake) => x.lesson?.title || x.paper!.title
const order = (x: Mistake) => (x.mastered ? '已掌握' : x.due <= day() ? '今日待练' : '待巩固')
export default function ReviewCenter({
  p,
  items,
  query,
  children,
}: {
  p: PaperContext
  items: Mistake[]
  query: string
  children: (x: Mistake) => ReactNode
}) {
  const [status, setStatus] = useState(location.hash.includes('/wrong/due') ? '今日待练' : '未掌握'),
    [kind, setKind] = useState(
      location.hash.includes('/due/reading') ? '阅读' : location.hash.includes('/due/listening') ? '听力' : ''
    ),
    [book, setBook] = useState(''),
    [paper, setPaper] = useState(''),
    [type, setType] = useState(''),
    [reason, setReason] = useState(''),
    [count, setCount] = useState(''),
    [part, setPart] = useState('')
  const [limit, setLimit] = useState(15)
  const pending = attemptsOf(p.data).filter((a) => ['待核对', '部分核对'].includes(statusOf(a)))
  const groups = ['今日待练', '待巩固', '已掌握']
  const counts = groups.map((s) => items.filter((i) => order(i) === s).length)
  const options = items.filter((x) => (!kind || kindLabel[x.kind] === kind) && (!book || label(x) === book))
  const filterCount = [kind, book, paper, type, reason, count, part].filter(Boolean).length
  const list = options.filter(
    (x) =>
      (!status || (status === '未掌握' ? !x.mastered : status === order(x))) &&
      (!paper || name(x) === paper) &&
      (!type || x.skill === type) &&
      (!reason || (x.reason || '待分析') === reason) &&
      (!part || x.section === part) &&
      (!count || x.errors >= Number(count)) &&
      [name(x), x.lesson?.qs[x.n - 1].stem, x.skill, x.reason, x.paper?.topic, 'Q' + x.n, label(x), x.section]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase())
  )
  function clear() {
    setKind('')
    setBook('')
    setPaper('')
    setType('')
    setReason('')
    setPart('')
    setCount('')
    setStatus('未掌握')
    setLimit(15)
  }
  function start(rows: Mistake[]) {
    const item = rows[0],
      paper = item.paper!,
      ids = retryIds(rows)
    if (!ids.length) return
    const existing = attemptsOf(p.data).find(
      (a) => !a.done && a.retry && a.paperId === paper.id && a.questionIds?.join() === ids.join()
    )
    const a: PaperAttempt = existing || {
      id: uid(),
      started: Date.now(),
      paperId: paper.id,
      questionIds: ids,
      section:
        paper.kind === 'listening' &&
        isBook(paper.doc) &&
        ids.every((n) => Math.ceil(n / 10) === Math.ceil(ids[0] / 10)) &&
        item.attempt &&
        p.data[attemptKey(item.attempt)]?.section
          ? Math.ceil(ids[0] / 10)
          : undefined,
      retry: true,
      mode: 'study',
      values: {},
    }
    if (!existing) p.save({ [attemptKey(a.id)]: a })
    location.hash = paper.kind + '/papers/try-' + a.id
  }
  const firstPaper = list.find((x) => x.paper && retryIds([x]).length)
  const batch = firstPaper ? list.filter((x) => x.root === firstPaper.root && retryIds([x]).length) : []
  const focus = location.hash.includes('/wrong/due') ? batch.slice(0, 5) : batch
  return (
    <section className="rv-center">
      <div className="rv-switch">
        {groups.map((s, i) => (
          <button key={s} aria-pressed={status === s} onClick={() => setStatus(status === s ? '未掌握' : s)}>
            {s}
            <b>{counts[i]}</b>
          </button>
        ))}
      </div>
      <details className="pr-panel rv-filters" open={window.matchMedia('(min-width: 720px)').matches}>
        <summary>筛选错题{filterCount ? ' · ' + filterCount + ' 项' : ''}</summary>
        <div className="pr-actions">
          <Filter label="全部状态" values={['未掌握', ...groups]} value={status} choose={setStatus} />
          <Filter
            label="全部科目"
            values={['阅读', '听力']}
            value={kind}
            choose={(v) => {
              setKind(v)
              setType('')
              setPaper('')
              setPart('')
            }}
          />
          <Filter
            label="全部来源"
            values={items.map(label)}
            value={book}
            choose={(v) => {
              setBook(v)
              setType('')
              setPaper('')
              setPart('')
            }}
          />
          <Filter label="全部试卷" values={options.map(name)} value={paper} choose={setPaper} />
          <Filter label="全部篇章" values={options.map((x) => x.section)} value={part} choose={setPart} />
          <Filter label="全部题型" values={options.map((x) => x.skill)} value={type} choose={setType} />
          <Filter
            label="全部错因"
            values={items.map((x) => x.reason || '待分析')}
            value={reason}
            choose={setReason}
          />
          <select aria-label="错误次数" value={count} onChange={(e) => setCount(e.target.value)}>
            <option value="">错误次数</option>
            {[2, 3, 5].map((v) => (
              <option key={v} value={v}>
                至少 {v} 次
              </option>
            ))}
          </select>
          <button onClick={clear} className="ps-flat">
            重置筛选
          </button>
        </div>
        <small>
          错题当天重练，答对后依次间隔 1、3、7、14 天。提前重做不跳级，答错后重新开始。多选题整组练习。
        </small>
      </details>
      {pending.length > 0 && (
        <details className="pr-panel">
          <summary>还有 {pending.length} 份答卷待核对</summary>
          {pending.map((a) => (
            <a key={a.id} href={'#' + findPaper(a.paperId)!.kind + '/papers/try-' + a.id}>
              {findPaper(a.paperId)!.title} · {statusOf(a)} <ArrowRight />
            </a>
          ))}
        </details>
      )}
      <div className="pr-row">
        <strong>
          {status || '全部'} · {list.length} 道
        </strong>
        {focus.length > 1 && (
          <button className="pr-primary" onClick={() => start(focus)}>
            重练 {name(focus[0])} 的 {focus.length} 道错题
          </button>
        )}
      </div>
      {!list.length && (
        <div className="pr-panel pr-hint">
          <CheckCircle2 />
          {!items.length ? '还没有已判错的题目' : '该条件下暂无错题'}
        </div>
      )}
      {list.slice(0, limit).map((x) => (
        <article className="pr-panel rv-entry" key={x.key}>
          <div className="pr-row">
            <span className="rv-kicker">
              {kindLabel[x.kind]} · {x.skill} {x.section}
            </span>
            <small>
              {order(x)}
              {!x.mastered && x.due > day() ? ' · ' + x.due : ''}
            </small>
          </div>
          <h3>
            {name(x)} · Q{x.n}
          </h3>
          <div className="pr-row">
            <small>
              {!x.mastered && x.stage > 0 ? '已通过 ' + x.stage + ' 轮 · ' : ''}错 {x.errors} 次 ·{' '}
              {x.reason || '待分析'} · 最近出错 {day(x.lastError)}
            </small>
            {x.paper && (
              <div className="pr-actions">
                <a href={'#' + x.kind + '/papers/try-' + x.attempt + '/q' + x.n}>查看原题</a>
                {retryIds([x]).length ? (
                  <button className="pr-primary" onClick={() => start([x])}>
                    <RotateCcw />
                    {x.group.length > 1 ? '重练本组' : '只练这题'}
                  </button>
                ) : (
                  <small>原卷缺页，仅保留历史</small>
                )}
              </div>
            )}
          </div>
          {x.lesson && children(x)}
        </article>
      ))}
      {list.length > limit && <button onClick={() => setLimit(limit + 15)}>再显示 15 题</button>}
    </section>
  )
}
