import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Bookmark, Check, ChevronDown, Mic, NotebookPen, Plus, Save, Square, Timer } from 'lucide-react'
import { ClipPlayer, clipOwner, clips, type Clip } from './Practice'
import PaperPdf from './PaperPdf'
import { isGeneral, isBook, type PaperProps } from './papers'
import { EssayReview, SpeechReview, TranscriptCompare, transcriptKey } from './OutputReview'
import { localSpeech, transcribeTrack } from './deviceCoach'
import './paperOral.css'

const stamp = (at: number) =>
  new Date(at).toLocaleString('zh-CN', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  })

function countWords(text: string) {
  return text.match(/[a-z]+(?:['’–-][a-z]+)*|\d+(?:[.,]\d+)*/gi)?.length || 0
}

function clock(seconds: number) {
  return [Math.floor(seconds / 60), seconds % 60].map((n) => String(n).padStart(2, '0')).join(':')
}

// Keep the official document on the device. Only the learner's work belongs in the attempt.
function Workspace({ item, children }: { item: PaperProps; children: ReactNode }) {
  const { paper, p, attempt } = item
  const [requestedSample, setSample] = useState(false)
  const material = useRef<HTMLDivElement>(null)
  const response = useRef<HTMLDivElement>(null)
  const hasExample = Boolean(!item.exam && attempt.done && paper.answerPages?.length)
  const sample = hasExample && requestedSample
  const writing = paper.kind === 'writing'
  const lastGoal =
    !item.exam && !attempt.done && attempt.mode === 'study'
      ? item.history.find((a) => a.paperId === paper.id && a.done && a.values.reflection?.trim())?.values
          .reflection
      : undefined
  function jump(el: HTMLDivElement | null) {
    el?.scrollIntoView({ block: 'start' })
  }
  return (
    <div className="pr-split po-workspace">
      <div ref={material} className="pr-material po-material">
        <div className="pr-row po-switch">
          <div className="pr-tabs">
            {hasExample ? (
              <>
                <button
                  className={!sample ? 'selected' : ''}
                  aria-pressed={!sample}
                  onClick={() => setSample(false)}
                >
                  题目
                </button>
                <button
                  className={sample ? 'selected' : ''}
                  aria-pressed={sample}
                  onClick={() => setSample(true)}
                >
                  {writing ? (isBook(paper.doc) ? '写作参考答卷' : '考生答卷与考官点评') : '示例回答'}
                </button>
              </>
            ) : (
              <b>{writing ? '写作题目' : '口语题目'}</b>
            )}
            {paper.promptNumber && <span className="pr-tag">本次练习第 {paper.promptNumber} 题</span>}
          </div>
          <button className="pr-small po-jump" onClick={() => jump(response.current)}>
            {writing ? '前往作文区' : '前往口语区'} ↓
          </button>
        </div>
        <PaperPdf
          key={sample ? 'sample' : 'prompt'}
          owner={p.userKey}
          doc={sample && isBook(paper.doc) ? paper.doc + 'key' : paper.doc}
          promptOnly={!sample}
          study={
            item.exam ? { paperId: paper.id, number: paper.part || 1, timed: true, review: false } : undefined
          }
          promptNumber={paper.promptNumber}
          positionKey={paper.id}
          pages={hasExample && sample ? paper.answerPages : paper.pages}
          addWord={p.addWord}
          notify={p.notify}
          title={(writing ? '写作' : '口语') + ' · ' + paper.title}
        />
      </div>
      <div className="po-response" ref={response}>
        <button className="pr-small po-jump" onClick={() => jump(material.current)}>
          ↑ 返回{hasExample ? '题目与示例' : '题目'}
        </button>
        {lastGoal && (
          <details className="po-example">
            <summary>上次同题复盘 · {writing ? '这次准备怎么改？' : '这次试着换一种说法'}</summary>
            <p>{lastGoal}</p>
          </details>
        )}
        {children}
        {hasExample && (
          <button
            className="pr-small po-jump"
            onClick={() => {
              setSample(true)
              jump(material.current)
            }}
          >
            ↑ 查看{writing ? (isBook(paper.doc) ? '写作参考答卷' : '考生答卷与考官点评') : '示例回答'}
          </button>
        )}
      </div>
    </div>
  )
}

function CollectActions({ item, selected = '' }: { item: PaperProps; selected?: string }) {
  const { p, paper } = item
  const excerpt = selected.trim()
  const source = (paper.kind === 'speaking' ? '口语' : '写作') + ' · ' + paper.title + ' · ' + paper.group
  return (
    <div className="pr-actions po-collect">
      <button
        className="pr-small"
        onClick={() => p.collect(excerpt, source, paper.kind === 'speaking' ? '口语素材' : '写作素材')}
      >
        <Bookmark /> {excerpt ? '收藏所选表达' : '记下好表达'}
      </button>
      <button className="pr-small" onClick={() => p.addWord(excerpt, '', source)}>
        <Plus /> 加入个人词库
      </button>
    </div>
  )
}

const speakingCriteria = [
  ['流利与连贯', '停顿自然，观点之间有联系'],
  ['词汇', '能换一种说法，搭配准确'],
  ['语法', '句式有变化，时态和主谓一致'],
  ['发音', '词重音清楚，听者容易理解'],
]

function Reflection({ item }: { item: PaperProps }) {
  const { paper, attempt, patch } = item
  const spoken = paper.kind === 'speaking'
  const ratings: number[] = attempt.values.ratings || []
  const criteria = spoken
    ? speakingCriteria
    : [
        paper.part === 1
          ? [
              '任务完成',
              isGeneral(paper) && paper.part === 1
                ? '说明写信目的，逐项回应要求，保持恰当语气'
                : '写出概述并比较主要特征，数据或步骤准确',
            ]
          : ['任务回应', '回应所有问题，立场清楚，有理由和例子支撑'],
        ['连贯与衔接', '每段有中心，前后衔接自然'],
        ['词汇', '用词和搭配恰当，检查拼写'],
        ['语法', '检查句式、时态、冠词和标点'],
      ]
  return (
    <section className="pr-panel po-review">
      <div className="pr-row">
        <h3>{spoken ? '口语自评' : '写作自查'}</h3>
        <small>已评 {ratings.filter(Boolean).length} / 4 项</small>
      </div>
      {criteria.map(([title, detail], i) => (
        <div className="po-dimension" key={title}>
          <div>
            <b>{title}</b>
            <small>{detail}</small>
          </div>
          <div role="group" aria-label={title}>
            {['待加强', '基本做到', '稳定'].map((name, j) => {
              const chosen = ratings[i] === j + 1
              return (
                <button
                  key={name}
                  className={chosen ? 'selected' : ''}
                  aria-pressed={chosen}
                  aria-label={title + ' · ' + name}
                  onClick={() => {
                    const next = criteria.map((_, k) => ratings[k] || 0)
                    next[i] = chosen ? 0 : j + 1
                    patch({ ratings: next })
                  }}
                >
                  {name}
                </button>
              )
            })}
          </div>
        </div>
      ))}
      <label className="po-field">
        <b>练习复盘</b>
        <textarea
          placeholder={
            spoken ? '回听后记下容易卡住的地方，下一次可以怎么说？' : '下一稿要修改哪一处？写下具体的改法。'
          }
          value={attempt.values.reflection || ''}
          onChange={(e) => patch({ reflection: e.target.value })}
        />
      </label>
      <small>自评和复盘自动保存，可随时补充。</small>
    </section>
  )
}

type Revision = { text: string; at: number }

function WrittenResponse(item: PaperProps) {
  const { attempt, paper, history, patch, finish, p } = item
  const { done, values } = attempt
  const draft: string = values.draft || ''
  const outline: string = values.outline || ''
  const revisions: Revision[] = values.revisions || []
  const target = paper.part === 1 ? 150 : 250
  const count = countWords(draft)
  const [selection, select] = useState('')
  const [compare, choose] = useState(0)
  const [confirm, ask] = useState(false)
  const versions = [
    ...revisions.map(({ text, at }, i) => ({
      text,
      at,
      title: '第 ' + (revisions.length - i) + ' 稿',
    })),
    ...history
      .filter((other) => other.id !== attempt.id && other.done && other.values.draft)
      .map((other) => ({ text: String(other.values.draft), at: other.done!, title: '同题交卷' })),
  ]
  const previous = versions.find((v) => v.at === compare) || versions[0]
  function saveRevision() {
    const at = Date.now()
    patch({ revisions: [{ text: draft, at }, ...revisions] })
    choose(at)
    p.notify('已保存第 ' + (revisions.length + 1) + ' 稿')
  }
  return (
    <div className="po-stack">
      <Workspace item={item}>
        <section className="pr-panel po-editor">
          <div className="pr-row">
            <h3>{done ? '已提交的作文' : '作文区'}</h3>
            <span className="pr-tag">
              Task {paper.part} · 至少 {target} 词
            </span>
          </div>
          {(!done || outline) && (
            <details className="po-outline" open={!!outline || undefined} key={done ? 'finished' : 'active'}>
              <summary>
                <NotebookPen /> 写作提纲 <ChevronDown />
              </summary>
              <textarea
                aria-label="写作提纲"
                readOnly={!!done}
                placeholder={
                  isGeneral(paper) && paper.part === 1
                    ? '写信目的、三项要求和语气…'
                    : paper.part === 1
                      ? '记下总体特征、分组和关键比较…'
                      : '列出立场、理由和例子…'
                }
                value={outline}
                onChange={(e) => patch({ outline: e.target.value })}
              />
              <small>提纲不计入正文字数。</small>
            </details>
          )}
          <div className="po-stack po-draft">
            <textarea
              lang="en"
              aria-label="作文正文"
              className="pr-draft"
              value={draft}
              spellCheck={false}
              autoCorrect="off"
              placeholder={done ? '交卷时没有正文' : 'Write your response here…'}
              readOnly={!!done}
              onChange={(e) => {
                select('')
                ask(false)
                patch({ draft: e.target.value })
              }}
              onSelect={(e) => {
                const field = e.currentTarget
                select(field.value.slice(field.selectionStart, field.selectionEnd))
              }}
            />
            <div className="pr-row">
              <b className={count >= target ? 'po-complete' : ''}>
                {count} / {target} 词
              </b>
              <small>
                {count >= target
                  ? '达到最低字数'
                  : done
                    ? '未达到最低字数'
                    : '还差 ' + (target - count) + ' 词'}
              </small>
            </div>
            <progress aria-label="最低字数达成进度" value={Math.min(count, target)} max={target} />
          </div>
          {!item.exam && <CollectActions item={item} selected={selection} />}
          {!done && !item.exam && (
            <>
              <small>草稿自动保存。手动保存版本后，可以对比改写前后的表达。</small>
              <div className="pr-row">
                <button disabled={!draft.trim() || draft === revisions[0]?.text} onClick={saveRevision}>
                  <Save /> 保存版本
                </button>
                {!confirm && (
                  <button className="pr-primary" disabled={!draft.trim()} onClick={() => ask(true)}>
                    <Check /> 提交作文
                  </button>
                )}
              </div>
              {confirm && (
                <div className="pr-summary">
                  <b>
                    {count < target ? '尚未达到最低字数，仍要提交吗？' : '提交后将保留这篇作文，确定交卷吗？'}
                  </b>
                  <div className="pr-actions">
                    <button onClick={() => ask(false)}>继续写作</button>
                    <button className="pr-primary" onClick={() => finish({ draft, outline })}>
                      确认交卷
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </section>
        {done && !item.exam && <EssayReview item={item} />}
        {!item.exam && <Reflection item={item} />}
      </Workspace>
      {!item.exam && previous && (
        <section className="pr-panel po-compare">
          <div className="pr-row">
            <h3>修改对照</h3>
            <select
              aria-label="选择对照稿"
              value={previous.at}
              onChange={(e) => choose(Number(e.target.value))}
            >
              {versions.map((v) => (
                <option key={v.at} value={v.at}>
                  {v.title} · {stamp(v.at)}
                </option>
              ))}
            </select>
          </div>
          <div className="pr-grid">
            <div>
              <small>
                {previous.title} · {countWords(previous.text)} 词
              </small>
              <p className="pr-copy">{previous.text}</p>
            </div>
            <div>
              <small>
                {done ? '交卷正文' : '当前草稿'} · {count} 词
              </small>
              <p className="pr-copy">{draft || '…'}</p>
            </div>
          </div>
        </section>
      )}
    </div>
  )
}

type PaperClip = Clip & { transcript?: string }

function stopRecorder(rec: MediaRecorder | null) {
  if (rec?.state === 'recording') rec.stop()
  rec?.stream.getTracks().forEach((track) => track.stop())
}

function useSpeech(item: PaperProps, limit: number) {
  const { attempt, p, paper } = item
  const owner = clipOwner(p.userKey)
  const [audio, setAudio] = useState<PaperClip[]>([])
  const [enabled, requestText] = useState(false)
  const [language, setLanguage] = useState<
    'unavailable' | 'downloadable' | 'downloading' | 'available' | 'checking' | 'idle'
  >('idle')
  async function prepareSpeech(install = false) {
    setLanguage('checking')
    const state = await localSpeech(install)
    if (live.current) {
      setLanguage(state)
      requestText(state === 'available')
    }
  }
  const [status, setStatus] = useState<'idle' | 'asking' | 'recording' | 'saving'>('idle')
  const [error, setError] = useState('')
  const [now, setNow] = useState(Date.now)
  const latest = useRef(item)
  latest.current = item
  const live = useRef(true)
  const recorder = useRef<MediaRecorder | null>(null)
  const request = useRef(0)
  const phase: string = attempt.done ? 'ended' : attempt.values.speechPhase || 'ready'
  const until: number = attempt.values.speechUntil || 0
  const active = phase === 'prep' || phase === 'answer'
  const remaining = active ? Math.max(0, Math.ceil((until - now) / 1000)) : limit

  useEffect(() => {
    let cancelled = false
    live.current = true
    clips<PaperClip[]>((s) => s.index('owner').getAll(owner))
      .then((rows) => {
        if (cancelled) return
        const { history, attempt } = latest.current
        const ids = new Set<number>([attempt, ...history].flatMap((a) => a.values.clipTimes || []))
        // Older local backups keep timestamps but don't include the extra paper metadata.
        const matches = rows.filter((c) => c.paperId === paper.id || (!c.paperId && ids.has(c.at)))
        setAudio((prev) => [...prev, ...matches.reverse().filter((c) => !prev.some((r) => r.at === c.at))])
      })
      .catch(() => {
        if (!cancelled) setError('无法打开本机录音库，仍可练习并下载录音。')
      })
    return () => {
      cancelled = true
      live.current = false
      request.current++
      stopRecorder(recorder.current)
    }
  }, [owner, paper.id])

  function stop() {
    const { patch, attempt } = latest.current
    const { speechPhase, speechUntil } = attempt.values
    if (speechPhase === 'prep') {
      patch({ speechPhase: 'prepared', speechUntil: 0 })
      return
    }
    const rec = recorder.current
    if (rec?.state === 'recording') {
      setStatus('saving')
      stopRecorder(rec)
    }
    const spent = limit - Math.ceil((speechUntil - Date.now()) / 1000)
    patch({ speechPhase: 'ended', speechUntil: 0, spokenSeconds: Math.max(0, Math.min(limit, spent)) })
  }

  useEffect(() => {
    // A change from another tab can finish this attempt without using the stop button.
    if (phase !== 'answer') stopRecorder(recorder.current)
    if (!active) return
    let ended = false
    function tick() {
      const at = Date.now()
      const secondsLeft = (time: number) => Math.ceil((until - time) / 1000)
      setNow((prev) => (secondsLeft(prev) === secondsLeft(at) ? prev : at))
      if (at < until || ended) return
      ended = true
      stop()
      latest.current.p.notify(
        phase === 'prep' ? '准备时间到，请开始回答。' : '回答时间到，来复盘这次表现吧。'
      )
    }
    const handle = window.setInterval(tick, 300)
    document.addEventListener('visibilitychange', tick)
    tick()
    return () => {
      window.clearInterval(handle)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [active, phase, until, limit])

  function start(prepare = false) {
    request.current++
    if (status === 'asking') setStatus('idle')
    const at = Date.now()
    setNow(at)
    latest.current.patch({
      speechPhase: prepare ? 'prep' : 'answer',
      speechUntil: at + (prepare ? 60 : limit) * 1000,
    })
  }

  async function record() {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      setError('当前浏览器无法录音，点击“只计时”也能作答。')
      return
    }
    let stream: MediaStream | undefined
    const token = ++request.current
    setError('')
    setStatus('asking')
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (!live.current || latest.current.attempt.done || request.current !== token) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }
      const rec = new MediaRecorder(stream)
      let endSpeech: ReturnType<typeof transcribeTrack>
      const chunks: Blob[] = []
      const at = Date.now()
      recorder.current = rec
      rec.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data)
      }
      rec.onstop = async () => {
        const recordedSeconds = Math.floor((Date.now() - at) / 1000)
        const pendingSpeech = endSpeech?.().catch(() => undefined)
        rec.stream.getTracks().forEach((track) => track.stop())
        recorder.current = null
        const speech = await pendingSpeech
        if (enabled && live.current && (!speech?.text || speech.partial))
          setError(
            speech?.text ? '转写提前停止，回听后可补全。' : '未得到转写。可手动输入或粘贴，未调用远程服务。'
          )
        const clip = {
          at,
          transcript: speech?.text,
          owner,
          title: paper.title + ' · ' + paper.group,
          paperId: paper.id,
          attemptId: attempt.id,
          blob: new Blob(chunks, { type: rec.mimeType || chunks[0]?.type }),
        }
        // A navigation can unmount the editor before MediaRecorder emits its final chunk.
        if (clip.blob.size) {
          clips((s) => s.put(clip)).catch(() => {
            if (live.current) setError('录音未能保存在浏览器，请在离开前下载。')
          })
        }
        if (!live.current) return
        setStatus('idle')
        if (clip.blob.size) setAudio((prev) => [clip, ...prev])
        else setError('没有收到录音，请检查麦克风或使用计时练习。')
        const values = latest.current.attempt.values
        latest.current.patch({
          speechPhase: 'ended',
          speechUntil: 0,
          spokenSeconds: Math.min(limit, recordedSeconds),
          clipTimes: clip.blob.size ? [at, ...(values.clipTimes || [])] : values.clipTimes || [],
        })
      }
      window.speechSynthesis?.cancel()
      rec.start()
      if (enabled) {
        try {
          endSpeech = transcribeTrack(stream.getAudioTracks()[0])
        } catch {
          /* Keep recording even if the installed recognizer fails. */
        }
      }
      setStatus('recording')
      start()
    } catch {
      stream?.getTracks().forEach((track) => track.stop())
      if (request.current !== token) return
      recorder.current = null
      if (live.current) {
        setStatus('idle')
        setError('麦克风不可用。可检查浏览器录音权限，或选择“只计时”。')
      }
    }
  }

  async function remove(clip: PaperClip) {
    if (!window.confirm('确定删除这段本机录音？删除后无法恢复。')) return
    try {
      await clips((s) => s.delete([owner, clip.at]))
      try {
        localStorage.removeItem(transcriptKey(owner, clip.at))
      } catch {
        if (live.current) setError('本机转写清理失败，请检查网站存储权限。')
      }
      if (!live.current) return
      setAudio((all) => all.filter((c) => c.at !== clip.at))
      const ids: number[] = latest.current.attempt.values.clipTimes || []
      if (ids.includes(clip.at)) latest.current.patch({ clipTimes: ids.filter((at) => at !== clip.at) })
    } catch {
      if (live.current) setError('本机录音删除失败，请稍后重试。')
    }
  }
  return {
    audio,
    error,
    remaining,
    active,
    phase,
    status,
    start,
    stop,
    record,
    remove,
    enabled,
    requestText,
    language,
    prepareSpeech,
  }
}

function Playback({
  audio,
  item,
  remove,
  repeat,
  manual,
  onManual,
}: {
  manual: boolean
  onManual: (hasText: boolean) => void
  repeat?: () => void
  audio: PaperClip[]
  item: PaperProps
  remove: (clip: PaperClip) => void
}) {
  const { attempt } = item
  const primaryPlayer = useRef<HTMLDivElement>(null)
  const [play, setPlay] = useState(0)
  const [compare, setCompare] = useState(0)
  const isCurrent = (c: PaperClip) => c.attemptId === attempt.id || attempt.values.clipTimes?.includes(c.at)
  const current = audio.filter(isCurrent)
  const first = current.find((c) => c.at === play) || current[0]
  const others = audio.filter((c) => c !== first)
  const second = others.find((c) => c.at === compare) || others[0]
  const manualKey = transcriptKey(clipOwner(item.p.userKey), attempt.id)
  function player(clip: PaperClip, list: PaperClip[], choose: (id: number) => void, title: string) {
    return (
      <div>
        <div className="pr-row">
          <b>{title}</b>
          {list.length > 1 && (
            <select aria-label={title} value={clip.at} onChange={(e) => choose(Number(e.target.value))}>
              {list.map((c) => (
                <option key={c.at} value={c.at}>
                  {isCurrent(c) ? '本次' : '同题'} · {stamp(c.at)}
                </option>
              ))}
            </select>
          )}
        </div>
        <ClipPlayer key={clip.at} clip={clip} remove={() => remove(clip)} />
      </div>
    )
  }
  return (
    <section className="pr-panel po-players">
      <h3>{first && second ? '录音对比' : first || second ? '录音回听' : '口语复说'}</h3>
      {first && <div ref={primaryPlayer}>{player(first, current, setPlay, '本次回答')}</div>}
      {first ? (
        <SpeechReview
          key={first.at}
          storageKey={transcriptKey(first.owner, first.at)}
          initial={first.transcript}
          player={primaryPlayer}
          repeat={repeat}
        />
      ) : null}
      {(!first || manual) && (
        <SpeechReview key={manualKey} storageKey={manualKey} onManual={onManual} repeat={repeat} />
      )}
      {second && player(second, others, setCompare, isCurrent(second) ? '本次其他录音' : '同题其他录音')}
      {second && (
        <TranscriptCompare
          key={second.at}
          storageKey={transcriptKey(second.owner, second.at)}
          initial={second.transcript}
        />
      )}
    </section>
  )
}

function SpokenResponse(item: PaperProps) {
  const { attempt, paper, patch, finish } = item
  const { values, done } = attempt
  const cue = paper.part === 2
  const single = paper.part === 1 ? 30 : 60
  const limit = cue ? 120 : values.fullSet ? 300 : single
  const [selection, select] = useState('')
  const oralZone = useRef<HTMLDivElement>(null)
  const [manual, setManual] = useState(false)
  const {
    phase,
    active,
    remaining,
    status,
    audio,
    error,
    start,
    stop,
    record,
    remove,
    enabled,
    requestText,
    language,
    prepareSpeech,
  } = useSpeech(item, limit)
  const preparing = phase === 'prep'
  const speaking = phase === 'answer'
  const recording = status === 'recording'
  const pending = status === 'asking' || status === 'saving'
  const canSubmit = Boolean(
    manual ||
      values.notes?.trim() ||
      values.reflection?.trim() ||
      values.ratings?.some(Boolean) ||
      values.spokenSeconds ||
      values.clipTimes?.length ||
      audio.some((c) => c.attemptId === attempt.id)
  )
  const label = preparing
    ? '准备中'
    : recording
      ? '正在录音'
      : speaking
        ? '回答中 · 仅计时'
        : phase === 'prepared'
          ? '准备结束'
          : '回答时间'
  return (
    <Workspace item={item}>
      <section className="pr-panel po-oral" ref={oralZone}>
        <div className="pr-row">
          <h3>{done ? '口语复盘' : '口语练习'}</h3>
          <span className="pr-tag">{paper.group}</span>
        </div>
        {!done && (
          <>
            {cue ? (
              <p>准备 1 分钟，记下关键词。准备好后点击录音或只计时，连续说 1–2 分钟。</p>
            ) : (
              <div className="pr-actions" role="group" aria-label="练习时长">
                <button
                  className={!values.fullSet ? 'selected' : ''}
                  aria-pressed={!values.fullSet}
                  disabled={active || pending}
                  onClick={() => patch({ fullSet: false })}
                >
                  单题练习 · {single} 秒
                </button>
                <button
                  className={values.fullSet ? 'selected' : ''}
                  aria-pressed={!!values.fullSet}
                  disabled={active || pending}
                  onClick={() => patch({ fullSet: true })}
                >
                  整组练习 · 5 分钟
                </button>
              </div>
            )}
            {!active && (
              <div className="po-recognition">
                <label>
                  <input
                    type="checkbox"
                    checked={enabled}
                    disabled={pending || language === 'checking'}
                    onChange={(e) => (e.target.checked ? void prepareSpeech() : requestText(false))}
                  />
                  录音时在本机转写英语
                </label>
                {language === 'checking' && <small>正在检查本机英语语音包…</small>}
                {language === 'available' && enabled && (
                  <small>录音结束后可回听校对。仅使用设备端识别。</small>
                )}
                {language === 'unavailable' && (
                  <small>本机识别不可用。可在下方手动转写，录音功能不受影响。</small>
                )}
                {(language === 'downloadable' || language === 'downloading') && (
                  <>
                    <small>本机英语语音包尚未就绪。可选用浏览器下载语音包，不会上传录音。</small>
                    <button
                      className="pr-small"
                      disabled={pending}
                      onClick={() => prepareSpeech(language === 'downloadable')}
                    >
                      {language === 'downloadable' ? '下载并启用语音包' : '重新检查语音包'}
                    </button>
                  </>
                )}
              </div>
            )}
            <div className={'po-timer' + (recording ? ' po-recording' : '')}>
              <div className="pr-row">
                <b aria-live="polite">
                  {recording && <i />} {label}
                </b>
                <strong role="timer" aria-label={label}>
                  {clock(remaining)}
                </strong>
              </div>
              <progress aria-label="剩余时间" value={remaining} max={preparing ? 60 : limit} />
            </div>
            <div className="pr-actions">
              {speaking ? (
                <button className="pr-primary" disabled={pending} onClick={stop}>
                  <Square /> {recording ? '停止并保存录音' : '结束回答'}
                </button>
              ) : (
                <>
                  {cue && !preparing && (
                    <button disabled={pending} onClick={() => start(true)}>
                      <Timer /> {phase === 'ready' ? '开始准备' : '重新准备'}
                    </button>
                  )}
                  <button className="pr-primary" disabled={pending} onClick={record}>
                    <Mic /> {status === 'asking' ? '等待授权' : status === 'saving' ? '保存中' : '开始录音'}
                  </button>
                  <button disabled={status === 'saving'} onClick={() => start()}>
                    只计时
                  </button>
                </>
              )}
            </div>
          </>
        )}
        {!active && values.spokenSeconds != null && <b>最近一次回答用时 {clock(values.spokenSeconds)}</b>}
        <small>录音仅保存在当前浏览器，可下载备份。无需授权麦克风也能完成练习。</small>
        {error && (
          <div className="po-error" role="alert">
            {error}
          </div>
        )}
        {(!done || values.notes) && (
          <label className="po-field">
            <b>{cue ? '准备笔记' : '作答笔记'}</b>
            <textarea
              readOnly={!!done}
              placeholder="用关键词记下观点、细节或例子…"
              value={values.notes || ''}
              onChange={(e) => {
                select('')
                patch({ notes: e.target.value })
              }}
              onSelect={(e) => {
                const field = e.currentTarget
                select(field.value.slice(field.selectionStart, field.selectionEnd))
              }}
            />
          </label>
        )}
        <CollectActions item={item} selected={selection} />
      </section>
      <Playback
        audio={audio}
        item={item}
        manual={manual}
        onManual={setManual}
        remove={remove}
        repeat={
          done || active || pending
            ? undefined
            : () => {
                oralZone.current?.scrollIntoView({ block: 'start' })
                void record()
              }
        }
      />
      <Reflection item={item} />
      {!done && (
        <div className="pr-row po-submit">
          <small>
            {active
              ? '请先结束回答。'
              : canSubmit
                ? '提交后可继续补充自评。'
                : '也可直接填写自评或复盘后提交。'}
          </small>
          <button
            disabled={active || status !== 'idle' || !canSubmit}
            className="pr-primary"
            onClick={() => finish()}
          >
            <Check /> 完成练习
          </button>
        </div>
      )}
    </Workspace>
  )
}

export default function PaperOral(item: PaperProps) {
  const View = item.paper.kind === 'speaking' ? SpokenResponse : WrittenResponse
  return <View key={item.p.userKey + ':' + item.attempt.id + ':' + item.paper.id} {...item} />
}
