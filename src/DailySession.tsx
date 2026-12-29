import { Fragment, useEffect, useState, type ReactNode } from 'react'
import { Highlighter, Bookmark, ArrowRight } from 'lucide-react'
import { unitFor, entries, optionPairs, validLength, type TaskEntry } from './dailyBank'
import { asset } from './dailyAsset'
import { DailyAudio } from './DailyAudio'
import type { PaperProps } from './papers'
import { verdict } from './review'

const letter = (n: number) => String.fromCharCode(n + 64)
type Selection = { line: number; start: number; end: number }
function highlighted(text: string, ranges: Selection[], quote?: string) {
  const i = quote ? text.toLowerCase().indexOf(quote.toLowerCase()) : -1
  const evidence = i < 0 ? [] : [i, i + quote!.length]
  const cuts = [...new Set([0, text.length, ...ranges.flatMap((r) => [r.start, r.end]), ...evidence])].sort(
    (a, b) => a - b
  )
  return cuts.slice(0, -1).map((at, j) => {
    const phrase = text.slice(at, cuts[j + 1])
    return at >= i && at < evidence[1] ? (
      <mark className="dh-evidence" key={j}>
        {phrase}
      </mark>
    ) : ranges.some((r) => r.start <= at && r.end > at) ? (
      <mark key={j}>{phrase}</mark>
    ) : (
      phrase
    )
  })
}
function Context({ text, input }: { text: string; input: (n: number) => ReactNode }) {
  const lines = text.split('\n')
  const fill = (s: string) =>
    s.split(/\{(\d+)\}/).map((v, i) => (i % 2 ? <Fragment key={i}>{input(Number(v))}</Fragment> : v))
  if (!text.includes('|'))
    return (
      <div className="dh-context">
        {lines.map((line, i) => (
          <div key={i}>{fill(line)}</div>
        ))}
      </div>
    )
  const cols = Math.max(...lines.map((l) => l.split('|').length))
  return (
    <div className="dh-table">
      <table>
        <tbody>
          {lines.map((l, i) => {
            const cells = l.split('|')
            return (
              <tr key={i}>
                {cells.map((cell, j) => (
                  <td key={j} colSpan={j === cells.length - 1 ? cols + 1 - cells.length : 1}>
                    {fill(cell)}
                  </td>
                ))}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
export function DailySession(props: PaperProps & { timer?: ReactNode }) {
  const { p, attempt: a, paper, patch, finish } = props
  const u = unitFor(paper.id)!,
    reading = u.kind === 'reading',
    done = !!a.done
  const { answers = {}, flags = {}, ranges = [], reasons = {} } = a.values
  const items = entries(u).filter((e) => !a.questionIds || a.questionIds.includes(e.n))
  const answered = items.filter((e) => answers[e.n]?.trim()).length
  const [focus, setFocus] = useState(props.initialQuestion || items[0]?.n)
  const [jump, seek] = useState<{ line: number; stamp: number }>()
  const [material, switchSide] = useState(reading && !done)
  const [zoom, setZoom] = useState('')
  const [confirm, showConfirm] = useState(false)
  const [selection, select] = useState<Selection>()
  const active = items.find((x) => x.n === focus)
  const selected = selection ? u.lines[selection.line - 1].slice(selection.start, selection.end).trim() : ''
  const saved = ranges as Selection[]
  function capture() {
    const sel = window.getSelection()
    if (!sel || !sel.rangeCount || sel.isCollapsed) return
    const range = sel.getRangeAt(0),
      para = range.startContainer.parentElement?.closest('[data-line]')
    if (!para || !para.contains(range.endContainer)) return
    const prior = document.createRange()
    prior.selectNodeContents(para)
    prior.setEnd(range.startContainer, range.startOffset)
    const start = prior.toString().length
    select({ line: Number(para.getAttribute('data-line')), start, end: start + range.toString().length })
  }
  function scroll(id: string) {
    requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: 'nearest' }))
  }
  function locate(n: number) {
    setFocus(n)
    switchSide(false)
    scroll('dq-' + n)
  }
  useEffect(() => {
    const nav = document.querySelector('.dh-numbers'),
      current = nav?.querySelector<HTMLElement>('[aria-current]')
    if (!nav || !current) return
    const container = nav.getBoundingClientRect(),
      rect = current.getBoundingClientRect()
    if (rect.left < container.left || rect.right > container.right)
      nav.scrollLeft += rect.left - container.left - container.width / 2
  }, [focus])
  useEffect(() => {
    if (props.initialQuestion) locate(props.initialQuestion)
  }, [props.initialQuestion])
  useEffect(() => {
    if (done) {
      switchSide(false)
      showConfirm(false)
      locate(props.initialQuestion || a.wrong?.[0] || items[0]?.n)
    }
  }, [done])
  function evidence(e: TaskEntry, line: number) {
    setFocus(e.n)
    switchSide(true)
    if (!reading) seek({ line, stamp: Date.now() })
    scroll(reading ? 'dp-' + line : 'dh-recording')
  }
  function save(n: number, value: string) {
    if (!done) {
      setFocus(n)
      patch({ answers: { ...answers, [n]: value } })
    }
  }
  function slot(n: number) {
    const entry = items.find((x) => x.n === n)
    if (!entry) return <span> […] </span>
    const { g, q } = entry
    const opts = optionPairs(g, q),
      value = answers[n] || ''
    return (
      <span id={'dq-' + n} className="dh-field">
        <b>{n}</b>
        {opts.length ? (
          <select
            aria-label={'Q' + n}
            disabled={done}
            value={value}
            onFocus={() => setFocus(n)}
            onChange={(e) => save(n, e.target.value)}
          >
            <option value="">—</option>
            {opts.map((o) => {
              const used =
                !g.reusable && items.some((x) => x.g === g && x.n !== n && answers[x.n] === o.label)
              return (
                <option key={o.label} value={o.label} disabled={used}>
                  {o.label}
                  {used ? ' · 已用' : ''}
                </option>
              )
            })}
          </select>
        ) : (
          <input
            aria-label={'Q' + n}
            value={value}
            readOnly={done}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            maxLength={100}
            onFocus={() => setFocus(n)}
            onChange={(e) => save(n, e.target.value)}
          />
        )}
        {!validLength(value, g) && <small>超出作答限制</small>}
      </span>
    )
  }
  function review(e: TaskEntry) {
    const { n, q, g, group } = e
    const ok = verdict(a, n)
    const multi = !!g.unordered
    const mine = group.map((i) => answers[i]).filter(Boolean)
    const key = items.filter((x) => group.includes(x.n)).map((x) => x.q.answer)
    return (
      <section key={n} className={'dh-note ' + (ok ? 'is-ok' : 'is-wrong')} id={'dr-' + n}>
        {!multi && <p lang="en">{q.stem}</p>}
        <strong>
          Q{n} · {ok ? '正确' : '错误'}
        </strong>
        　{multi ? '本组所选' : '你的答案'} {mine.join(' / ') || '未答'}　{multi ? '本组答案' : '参考答案'}{' '}
        {key.join(' / ')}
        {a.values.over?.includes(n) && <p>超出题目规定的字数或数字限制。</p>}
        <p>
          {multi ? q.answer + ' · ' : ''}
          {q.why}
        </p>
        {q.quote && <blockquote lang="en">{q.quote}</blockquote>}
        {q.pair && (
          <p className="dh-pair">
            {q.pair[0]} → {q.pair[1]}
          </p>
        )}
        {q.syntax && <p>{q.syntax}</p>}
        <div className="pr-actions">
          {q.evidence.map((line) => (
            <button className="pr-small" key={line} onClick={() => evidence(e, line)}>
              {reading ? '定位 ' + letter(line) + ' 段' : '复听第 ' + line + ' 句'}
            </button>
          ))}
          {!ok && (
            <select
              aria-label={'Q' + n + ' 错因'}
              value={reasons[n] || ''}
              onChange={(event) => patch({ reasons: { ...reasons, [n]: event.target.value } })}
            >
              <option value="">记录错因</option>
              {[
                '定位错误',
                '同义替换',
                '拼写或单复数',
                '字数限制',
                '时间不足',
                ...(reading ? ['长难句', '判断依据'] : ['跟丢录音', '干扰与改口', '连读弱读']),
                '其他',
              ].map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          )}
          {q.quote && (
            <button
              className="pr-small"
              onClick={() => p.collect(q.quote!, paper.title + ' · Q' + n, undefined, q.why)}
            >
              摘录
            </button>
          )}
        </div>
      </section>
    )
  }
  const questionGroups = u.groups.map((g, i) => {
    const group = items.filter((x) => x.g === g)
    if (!group.length) return null
    const first = group[0].n,
      last = group.at(-1)!.n
    const bank = g.options ? optionPairs(g, group[0].q) : []
    const selected = group.map((x) => answers[x.n]).filter(Boolean)
    return (
      <section key={i} className="dh-group">
        <small>
          Questions {first}
          {first !== last ? '–' + last : ''} · {g.type}
        </small>
        <h3 lang="en">{g.instruction}</h3>
        {g.diagram && (
          <button
            type="button"
            aria-label={'放大' + g.type}
            className="dh-zoom"
            onClick={() => setZoom(g.diagram!)}
          >
            <img alt={g.type} src={asset(g.diagram)} />
            <small>点击放大</small>
          </button>
        )}
        {g.unordered ? (
          <div className="dh-options" lang="en">
            {group.map((x) => (
              <span id={'dq-' + x.n} key={x.n} />
            ))}
            {bank.map((o) => (
              <label key={o.label}>
                <input
                  type="checkbox"
                  checked={selected.includes(o.label)}
                  disabled={done || (!selected.includes(o.label) && selected.length >= group.length)}
                  onChange={(event) => {
                    const next = event.target.checked
                      ? [...selected, o.label]
                      : selected.filter((v) => v !== o.label)
                    patch({
                      answers: {
                        ...answers,
                        ...Object.fromEntries(group.map((x, j) => [x.n, next[j] || ''])),
                      },
                    })
                    setFocus(group[Math.max(0, next.length - 1)].n)
                  }}
                />
                <span>
                  <b>{o.label}</b>　{o.text}
                </span>
              </label>
            ))}
          </div>
        ) : (
          <>
            {!!bank.length && (
              <div lang="en" className="dh-bank">
                {bank.map((o) => (
                  <div key={o.label}>
                    <b>{o.label}</b> {o.text}
                  </div>
                ))}
              </div>
            )}
            {g.context ? (
              <div lang="en">
                <Context text={g.context} input={slot} />
              </div>
            ) : (
              group.map(({ q, n }) => (
                <div className="dh-prompt" key={n} lang="en">
                  {q.choices ? (
                    <>
                      <div id={'dq-' + n}>
                        <b>{n}</b>　{q.stem}
                      </div>
                      <div className="dh-options">
                        {optionPairs(g, q).map((o) => (
                          <label key={o.label}>
                            <input
                              type="radio"
                              disabled={done}
                              name={'Q' + n}
                              value={o.label}
                              checked={answers[n] === o.label}
                              onChange={() => save(n, o.label)}
                            />
                            <span>
                              <b>{o.label}</b>　{o.text}
                            </span>
                          </label>
                        ))}
                      </div>
                    </>
                  ) : (
                    <>
                      {slot(n)} {q.stem}
                    </>
                  )}
                </div>
              ))
            )}
          </>
        )}
        {done && group.map(review)}
      </section>
    )
  })
  return (
    <div
      className={
        'dh-session ' + (material ? 'show-source' : 'show-questions') + (reading || done ? ' split' : '')
      }
    >
      <div id="dh-top" className="dh-tools">
        {props.timer}
        <div className="dh-toggles">
          <button className={material ? 'selected' : ''} onClick={() => switchSide(true)}>
            {reading ? '文章' : '精听'}
          </button>
          <button className={!material ? 'selected' : ''} onClick={() => switchSide(false)}>
            {done ? '解析' : '答题'}
          </button>
        </div>
        <div className="dh-numbers">
          {items.map((e) => (
            <button
              key={e.n}
              aria-label={'前往第 ' + e.n + ' 题'}
              aria-current={focus === e.n ? 'step' : undefined}
              className={
                done ? (verdict(a, e.n) ? 'correct' : 'incorrect') : answers[e.n]?.trim() ? 'filled' : ''
              }
              onClick={() => (done ? (setFocus(e.n), switchSide(false), scroll('dr-' + e.n)) : locate(e.n))}
            >
              {e.n}
              {flags[e.n] && <sup>•</sup>}
            </button>
          ))}
        </div>
        <div className="pr-actions">
          {done ? (
            <small>
              {a.interrupted
                ? '播放中断 · 辅助练习'
                : a.retry
                  ? '重练'
                  : a.mode === 'study'
                    ? '自由练习'
                    : '限时训练'}{' '}
              · 用时 {Math.floor((a.done! - a.started) / 60000)} 分{' '}
              {Math.floor((a.done! - a.started) / 1000) % 60} 秒
            </small>
          ) : (
            <>
              <small>
                已答 {answered}/{items.length}
              </small>
              <button
                className={'pr-small ' + (flags[focus] ? 'selected' : '')}
                onClick={() => patch({ flags: { ...flags, [focus]: !flags[focus] } })}
              >
                <Bookmark /> 标记 {focus}
              </button>
              <button className="pr-small pr-primary" onClick={() => showConfirm(true)}>
                提交答卷
              </button>
            </>
          )}
        </div>
      </div>
      {confirm && !done && (
        <div id="dh-confirm" className="pr-panel dh-confirm" role="alert">
          <b>
            {answered < items.length ? '还有 ' + (items.length - answered) + ' 题未答。' : ''}
            交卷后将显示答案和解析。
          </b>
          <div className="pr-actions">
            <button onClick={() => showConfirm(false)}>继续作答</button>
            <button className="pr-primary" onClick={() => finish()}>
              确认交卷
            </button>
          </div>
        </div>
      )}
      {zoom && (
        <dialog
          className="dh-diagram"
          onCancel={() => setZoom('')}
          ref={(d) => {
            if (d && !d.open) d.showModal()
          }}
        >
          <button onClick={() => setZoom('')}>关闭图示</button>
          <div>
            <img src={asset(zoom)} alt="放大图示" />
          </div>
        </dialog>
      )}
      <div className="dh-work">
        {reading ? (
          <article className="pr-panel dh-source">
            <div className="dh-markbar">
              {selected ? (
                <>
                  <button
                    className="pr-small"
                    onClick={() => {
                      patch({ ranges: [...saved, selection] })
                      select(undefined)
                      window.getSelection()?.removeAllRanges()
                    }}
                  >
                    <Highlighter /> 划重点
                  </button>
                  {(done || a.mode === 'study') && (
                    <>
                      <button className="pr-small" onClick={() => p.collect(selected, paper.title)}>
                        摘录
                      </button>
                      {selected.split(/\s+/).length <= 4 && (
                        <button
                          className="pr-small"
                          onClick={() => p.addWord(selected, u.lines[selection!.line - 1], paper.title)}
                        >
                          加入生词
                        </button>
                      )}
                    </>
                  )}
                </>
              ) : (
                <small>选中段内文字即可划重点{done || a.mode === 'study' ? '、摘录或加生词' : ''}</small>
              )}
              {!!saved.length && (
                <button className="pr-small" onClick={() => patch({ ranges: saved.slice(0, -1) })}>
                  撤销划线
                </button>
              )}
            </div>
            <h2 lang="en">{u.title}</h2>
            <div onMouseUp={capture} onTouchEnd={() => setTimeout(capture, 100)} onKeyUp={capture}>
              {u.lines.map((text, i) => (
                <div
                  className={'dh-paragraph ' + (done && active?.q.evidence.includes(i + 1) ? 'target' : '')}
                  id={'dp-' + (i + 1)}
                  key={i}
                >
                  <b>{letter(i + 1)}</b>
                  <p lang="en" data-line={i + 1}>
                    {highlighted(
                      text,
                      saved.filter((r) => r.line === i + 1),
                      done && active?.q.evidence.includes(i + 1) ? active?.q.quote : undefined
                    )}
                  </p>
                </div>
              ))}
            </div>
          </article>
        ) : (
          <div id="dh-recording" className="dh-source">
            <DailyAudio {...props} unit={u} jump={jump} />
          </div>
        )}
        <article className="pr-panel dh-questions">
          {questionGroups}
          {done ? (
            <div className="pr-actions">
              <a href="#notes/wrong">
                查看错题本 <ArrowRight />
              </a>
              <a href={'#' + paper.kind}>下一组练习</a>
            </div>
          ) : (
            <button
              className="pr-primary"
              onClick={() => {
                showConfirm(true)
                scroll('dh-confirm')
              }}
            >
              提交答卷
            </button>
          )}
        </article>
      </div>
    </div>
  )
}
