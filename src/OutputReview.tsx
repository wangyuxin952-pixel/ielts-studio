import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { Check, Clock, Mic, Play, RotateCcw } from 'lucide-react'
import { attemptsOf, isGeneral, type PaperProps } from './papers'
import { applyCheck, languageChecks, recurringChecks, writingFocus } from './outputCoach'
import { deviceProofread, hasProofreader } from './deviceCoach'

function Checks({
  text,
  spoken = false,
  edit,
}: {
  text: string
  spoken?: boolean
  edit?: (value: string) => void
}) {
  const checks = useMemo(() => languageChecks(text, spoken), [text, spoken])
  const [more, showMore] = useState(false)
  if (!text.trim()) return null
  if (!checks.length) return <small>当前规则没有发现常见问题。请继续按下方四项标准复盘。</small>
  return (
    <div className="po-checks">
      <b>建议核对 {checks.length} 处</b>
      {checks.slice(0, more ? 30 : 3).map((c) => {
        const end = c.start + c.fragment.length
        const before =
          text
            .slice(0, c.start)
            .split(/[.!?\n]/)
            .pop() || ''
        const after = text.slice(end).split(/(?<=[.!?\n])/)[0]
        return (
          <div className="po-example" key={c.kind + c.start}>
            <small>{c.kind}</small>
            <p lang="en">
              {before.length > 95 ? '…' : ''}
              {before.slice(-95)}
              <mark>{c.fragment}</mark>
              {after.slice(0, 95)}
              {after.length > 95 ? '…' : ''}
            </p>
            {c.replacement && <b lang="en">→ {c.replacement}</b>}
            <small>{c.reason}</small>
            {!!edit && c.replacement && (
              <button className="pr-small" onClick={() => edit(applyCheck(text, c))}>
                <Check />
                在二稿中修改
              </button>
            )}
          </div>
        )
      })}
      {checks.length > 3 && (
        <button className="pr-small" onClick={() => showMore(!more)}>
          {more ? '收起建议' : '展开建议 · 最多 30 处'}
        </button>
      )}
    </div>
  )
}

function OptionalAI({ text }: { text: string }) {
  const [busy, pending] = useState(false)
  const [result, change] = useState<{ original: string; answer?: string }>()
  if (!text.trim()) return null
  if (!hasProofreader()) return <small>当前浏览器没有设备端 AI 校对，已使用本机规则检查。</small>
  async function proofread() {
    pending(true)
    const answer = await deviceProofread(text).catch(() => undefined)
    change({ original: text, answer })
    pending(false)
  }
  return (
    <div className="po-checks">
      <button disabled={busy} onClick={proofread}>
        {busy ? '设备端检查中…' : '使用设备端 AI 校对'}
      </button>
      <small>仅使用本机已安装的英文校对模型，供你参考。不会自动更改原文。</small>
      {result?.original === text && (
        <div role="status" className="po-example">
          {!result.answer ? (
            '本机模型不可用或文本过长。可继续使用本机规则检查。'
          ) : result.answer === text ? (
            '本机模型没有给出修改。'
          ) : (
            <>
              <small>建议稿 · 请核对原意</small>
              <p lang="en">{result.answer}</p>
            </>
          )}
        </div>
      )}
    </div>
  )
}

export function EssayReview({ item }: { item: PaperProps }) {
  const { paper, attempt, patch, p } = item
  const original: string = attempt.values.draft || ''
  const second: string | undefined = attempt.values.rewrite
  const text = second ?? original
  const [revising, open] = useState(second != null)
  const revisionField = useRef<HTMLTextAreaElement>(null)
  const { essays, issues } = useMemo(() => {
    const essays = attemptsOf(p.data)
      .filter((a) => a.done && typeof a.values.draft === 'string' && a.values.draft.trim())
      .sort((a, b) => b.done! - a.done!)
      .slice(0, 10)
      .map((a) => a.values.draft as string)
    return { essays, issues: recurringChecks(essays) }
  }, [p.data])
  function edit(value: string) {
    open(true)
    patch({ rewrite: value })
    requestAnimationFrame(() => revisionField.current?.focus())
  }
  const focus = writingFocus(text, paper.part || 2, isGeneral(paper))
  if (!original.trim()) return null
  return (
    <section className="pr-panel po-coach">
      <div className="pr-row">
        <h3>作文精改</h3>
        <span className="pr-tag">本机检查 · 不估分</span>
      </div>
      <small>根据常见语言规则提示可疑用法，请结合原意判断。改写只更新二稿，保留交卷原文。</small>
      <Checks text={text} edit={edit} />
      {!revising ? (
        <button onClick={() => edit(original)}>基于交卷正文写二稿</button>
      ) : (
        <>
          <label className="po-field">
            <b>二稿 · 自动保存</b>
            <textarea
              aria-label="二稿正文"
              ref={revisionField}
              lang="en"
              spellCheck={false}
              className="po-rewrite"
              value={text}
              onChange={(e) => patch({ rewrite: e.target.value })}
            />
          </label>
          <small>
            规则提示从交卷时的 {languageChecks(original).length} 处变为 {languageChecks(text).length}{' '}
            处。二稿与交卷正文使用同一账户存储。
          </small>
          <details>
            <summary>对照交卷稿与二稿</summary>
            <div className="po-example">
              <small>交卷稿</small>
              <p lang="en">{original}</p>
            </div>
            <div className="po-example">
              <small>二稿</small>
              <p lang="en">{text}</p>
            </div>
          </details>
          <button
            className="pr-small"
            disabled={text === original}
            onClick={() => {
              if (confirm('将二稿恢复为交卷正文？当前改写将被覆盖。')) edit(original)
            }}
          >
            <RotateCcw />
            恢复为交卷正文
          </button>
        </>
      )}
      <OptionalAI text={text} />
      <div className="po-example">
        <b>对照题目检查内容</b>
        {focus.map((point) => (
          <p key={point}>{point}</p>
        ))}
      </div>
      <div className="po-checks">
        <b>近 {essays.length} 篇交卷作文 · 反复出现的提示</b>
        {issues.length ? (
          <div className="pr-actions">
            {issues.map(([kind, count]) => (
              <span key={kind} className="pr-tag">
                {kind} · {count} 篇
              </span>
            ))}
          </div>
        ) : (
          <small>同类问题在至少两篇交卷稿中出现后会显示在这里。</small>
        )}
      </div>
    </section>
  )
}

type Cue = { time: number; quote: string; revision: string }
type Transcript = { text: string; cues: Cue[] }
export function transcriptKey(owner: string, record: string | number) {
  return 'ielts-transcript:' + JSON.stringify([owner, record])
}

function readTranscript(key: string, initial: string): Transcript {
  try {
    const current = JSON.parse(localStorage.getItem(key) || 'null')
    if (
      typeof current?.text === 'string' &&
      Array.isArray(current.cues) &&
      current.cues.every(
        (cue: Cue) =>
          Number.isFinite(cue?.time) && typeof cue?.quote === 'string' && typeof cue?.revision === 'string'
      )
    )
      return current
  } catch {}
  return { text: initial, cues: [] }
}

const clock = (n: number) =>
  [Math.floor(n / 60), Math.floor(n % 60)].map((v) => String(v).padStart(2, '0')).join(':')

export function TranscriptCompare({ storageKey, initial = '' }: { storageKey: string; initial?: string }) {
  const [draft] = useState(() => readTranscript(storageKey, initial))
  if (!draft.text && !draft.cues.length) return null
  return (
    <details className="po-example">
      <summary>对照这段录音的转写和笔记</summary>
      {draft.text && <p lang="en">{draft.text}</p>}
      {draft.cues.map(({ time, quote, revision }, index) => (
        <p key={index}>
          <b>{clock(time)}</b> {quote} {revision && '→ ' + revision}
        </p>
      ))}
    </details>
  )
}

export function SpeechReview({
  storageKey,
  initial = '',
  player,
  repeat,
  onManual,
}: {
  storageKey: string
  initial?: string
  player?: RefObject<HTMLDivElement | null>
  repeat?: () => void
  onManual?: (hasText: boolean) => void
}) {
  const [draft, change] = useState(() => readTranscript(storageKey, initial))
  const [error, report] = useState('')
  const input = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    onManual?.(
      Boolean(draft.text.trim() || draft.cues.some((cue) => cue.quote.trim() || cue.revision.trim()))
    )
  }, [draft, onManual])
  function save(value: Transcript) {
    change(value)
    try {
      localStorage.setItem(storageKey, JSON.stringify(value))
      report('')
    } catch {
      report('本机存储不可用。离开前请复制转写和笔记。')
    }
  }
  function add() {
    const audio = player?.current?.querySelector('audio')
    const field = input.current
    const quote = field?.value.slice(field.selectionStart, field.selectionEnd) || ''
    const time = audio?.currentTime || 0
    save({ ...draft, cues: [{ time, quote, revision: '' }, ...draft.cues] })
  }
  function jump(t: number) {
    const audio = player?.current?.querySelector('audio')
    if (!audio) return
    try {
      audio.currentTime = t
      void audio.play().catch(() => report('请手动点击播放。'))
    } catch {
      report('当前浏览器不支持定位，请手动拖动进度。')
    }
  }
  return (
    <details className="po-transcript" open={!!initial || undefined}>
      <summary>
        {player ? '转写与时间标记' : '手动转写与复说'}
        {draft.cues.length ? ' · ' + draft.cues.length + ' 处' : ''}
      </summary>
      <div className="po-checks">
        <small>转写和标记只存当前浏览器，不随账户同步。机器转写可能遗漏停顿或识别错词，请先回听核对。</small>
        <textarea
          aria-label="口语转写"
          ref={input}
          lang="en"
          spellCheck={false}
          placeholder="输入或粘贴英文转写，可选中一句再添加标记…"
          value={draft.text}
          onChange={(e) => save({ ...draft, text: e.target.value })}
        />
        {error && <small role="status">{error}</small>}
        <div className="pr-actions">
          <button onClick={add}>
            <Clock />
            {player ? '标记当前时间' : '添加改说笔记'}
          </button>
          {repeat && (
            <button className="pr-small" onClick={repeat}>
              <Mic />
              再录一次
            </button>
          )}
        </div>
        {draft.cues.map((cue, index) => {
          function amend(next: Partial<Cue>) {
            save({
              ...draft,
              cues: draft.cues.map((other, i) => (i === index ? { ...cue, ...next } : other)),
            })
          }
          return (
            <div key={draft.cues.length - index} className="po-example">
              <div className="pr-row">
                {player ? (
                  <button className="pr-small" onClick={() => jump(cue.time)}>
                    <Play />
                    {clock(cue.time)} 回听
                  </button>
                ) : (
                  <b>改说对照</b>
                )}
                <button
                  className="pr-small"
                  onClick={() => {
                    if (!(cue.quote || cue.revision) || confirm('移除这条改说笔记？'))
                      save({ ...draft, cues: draft.cues.filter((_, n) => n !== index) })
                  }}
                >
                  移除
                </button>
              </div>
              <input
                aria-label="口语原句"
                spellCheck={false}
                value={cue.quote}
                onChange={(e) => amend({ quote: e.target.value })}
                placeholder="原句或卡住的位置"
              />
              <input
                aria-label="改说版本"
                spellCheck={false}
                value={cue.revision}
                onChange={(e) => amend({ revision: e.target.value })}
                placeholder="换一种说法，再录一次"
              />
            </div>
          )
        })}
        <Checks text={draft.text} spoken />
        <OptionalAI text={draft.text} />
        <small>转写主要帮助发现重复、停顿词和语法问题。发音和节奏请对照两次录音判断。</small>
      </div>
    </details>
  )
}
