import { useEffect, useRef, useState } from 'react'
import { BookmarkPlus, Mic, Play, Square, Trash2 } from 'lucide-react'
import { questionRange } from './paperGrading'
import type { PaperProps } from './papers'
import { localPhrases, removePhrase, savePhrase, stamp, type AudioKey, type Phrase } from './listeningLocal'

type Props = Pick<PaperProps, 'paper' | 'attempt' | 'p'> & {
  scope: AudioKey
  source: string
  start: number
  end?: number
  track: number
  replay: (item: Phrase) => void
  pause: () => void
}

export function PhraseReview({ paper, attempt, p, scope, source, start, end, track, replay, pause }: Props) {
  const ids = paper.questionIds || questionRange(paper.first ?? 1, paper.last ?? 40)
  const n = ids.includes(attempt.values.cursor) ? attempt.values.cursor : ids[0]
  const [clips, setClips] = useState<Phrase[]>([])
  const [ready, setReady] = useState(false)
  const [message, warn] = useState('')
  const [filter, choose] = useState<'all' | 'current' | 'wrong'>('all')
  const [selected, select] = useState('')
  const [expanded, expand] = useState(false)
  const latest = useRef<Phrase[]>([])
  useEffect(() => {
    let live = true
    localPhrases(scope)
      .then((items) => {
        if (!live) return
        latest.current = items.reverse()
        setClips(latest.current)
      })
      .catch(() => {
        if (live) warn('本机片段库不可用，当前听写和跟读仅本次可用。')
      })
      .finally(() => {
        if (live) setReady(true)
      })
    return () => {
      live = false
    }
  }, [scope[0], scope[1], scope[2]])

  function update(item: Phrase) {
    const list = latest.current
    latest.current = list.some((c) => c.id === item.id)
      ? list.map((c) => (c.id === item.id ? item : c))
      : [item, ...list]
    setClips(latest.current)
    savePhrase(scope, item).catch(() => warn('未能保存到本机。请在离开前备份听写或检查存储权限。'))
  }
  function add() {
    if (end === undefined) return
    const saved = clips.find(
      (c) =>
        c.question === n && c.source === source && c.track === track && c.start === start && c.end === end
    )
    const item = saved ?? { id: Date.now().toString(), question: n, source, track, start, end, text: '' }
    if (!saved) update(item)
    choose('all')
    select(item.id)
    expand(true)
    pause()
  }
  async function remove(item: Phrase) {
    if (!window.confirm('删除这条片段及其听写和跟读录音？原录音不会删除。')) return
    try {
      await removePhrase(scope, item.id)
      latest.current = latest.current.filter((c) => c.id !== item.id)
      setClips(latest.current)
      select('')
    } catch {
      warn('片段未能删除，请检查浏览器存储权限。')
    }
  }
  const wrong = clips.filter((c) => attempt.wrong?.includes(c.question))
  const list =
    filter === 'wrong' ? wrong : filter === 'current' ? clips.filter((c) => c.question === n) : clips
  const current = list.find((c) => c.id === selected) || list[0]
  return (
    <>
      <div className="pr-actions pa-saved">
        {end !== undefined && (
          <button className="pr-primary" disabled={!ready} onClick={add}>
            <BookmarkPlus />
            保存到第 {n} 题
          </button>
        )}
        {clips.length > 0 ? (
          <button aria-expanded={expanded} onClick={() => expand(!expanded)}>
            {expanded ? '收起片段' : '精听片段'} · {clips.length}
          </button>
        ) : (
          <small>用 A、B 标出一句话，再保存到第 {n} 题进行听写和跟读。</small>
        )}
        {!!attempt.done && clips.length > 0 && (
          <button
            className={filter === 'wrong' && expanded ? 'selected' : ''}
            onClick={() => {
              choose(filter === 'wrong' && expanded ? 'all' : 'wrong')
              expand(true)
            }}
          >
            仅错题 · {wrong.length}
          </button>
        )}
      </div>
      {message && (
        <p className="pa-alert" role="alert">
          {message}
        </p>
      )}
      {expanded && clips.length > 0 && (
        <section className="pa-review" aria-label="精听片段">
          <div className="pr-actions">
            <select
              aria-label="筛选精听片段"
              value={filter}
              onChange={(e) => choose(e.target.value as typeof filter)}
            >
              <option value="all">全部题目</option>
              <option value="current">第 {n} 题</option>
              {!!attempt.done && <option value="wrong">本次错题</option>}
            </select>
            {current && (
              <select aria-label="选择精听片段" value={current.id} onChange={(e) => select(e.target.value)}>
                {list.map((c, i) => (
                  <option key={c.id} value={c.id}>
                    {i + 1}. 第 {c.question} 题 · 音轨 {c.track + 1} · {stamp(c.start, true)}–
                    {stamp(c.end, true)}
                  </option>
                ))}
              </select>
            )}
          </div>
          {current ? (
            <PhraseEditor
              key={current.id}
              clip={current}
              p={p}
              paper={paper}
              update={(v) => {
                const saved = latest.current.find((c) => c.id === current.id)
                if (saved) update({ ...saved, ...v })
              }}
              remove={() => void remove(current)}
              replay={current.source === source ? () => replay(current) : undefined}
              pause={pause}
            />
          ) : (
            <small>
              {filter === 'wrong' ? '本次错题还没有已保存的片段。' : '当前题目还没有已保存的片段。'}
            </small>
          )}
        </section>
      )}
    </>
  )
}

type EditorProps = Pick<Props, 'p' | 'paper' | 'pause'> & {
  clip: Phrase
  update: (change: Partial<Phrase>) => void
  remove: () => void
  replay?: () => void
}

function PhraseEditor({ clip, p, paper, replay, pause, update, remove }: EditorProps) {
  const [word, setWord] = useState('')
  const [status, setStatus] = useState<'idle' | 'asking' | 'recording'>('idle')
  const recorder = useRef<MediaRecorder | null>(null)
  const live = useRef(true)
  const voice = useRef<HTMLAudioElement>(null)
  const busy = status !== 'idle'

  useEffect(() => {
    if (!clip.voice || !voice.current) return
    const src = URL.createObjectURL(clip.voice)
    voice.current.src = src
    return () => URL.revokeObjectURL(src)
  }, [clip.voice])

  useEffect(() => {
    live.current = true
    return () => {
      live.current = false
      stop()
    }
  }, [])

  function stop() {
    const rec = recorder.current
    if (rec?.state === 'recording') rec.stop()
    rec?.stream.getTracks().forEach((t) => t.stop())
  }

  async function record() {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder)
      return p.notify('当前浏览器无法录音，仍可回放和听写。')
    if (clip.voice && !window.confirm('重新录制会替换这条片段的跟读录音，继续吗？')) return
    pause()
    voice.current?.pause()
    setStatus('asking')
    let stream: MediaStream | undefined
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (!live.current) {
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
        window.clearTimeout(timer)
        rec.stream.getTracks().forEach((t) => t.stop())
        recorder.current = null
        if (chunks.length) update({ voice: new Blob(chunks, { type: rec.mimeType || chunks[0].type }) })
        else if (live.current) p.notify('未录到声音，请检查麦克风。')
        if (live.current) setStatus('idle')
      }
      rec.start()
      const timer = window.setTimeout(stop, 60000)
      setStatus('recording')
    } catch {
      stream?.getTracks().forEach((t) => t.stop())
      if (live.current) {
        setStatus('idle')
        p.notify('无法使用麦克风，请检查浏览器录音权限。')
      }
    }
  }

  function collect() {
    const text = word.trim()
    if (!text) return
    p.addWord(text, undefined, paper.title + ' · 听力第 ' + clip.question + ' 题')
    setWord('')
  }

  return (
    <>
      <div className="pr-row">
        <div className="pr-actions">
          <button
            disabled={!replay || busy}
            onClick={() => {
              voice.current?.pause()
              replay?.()
            }}
          >
            <Play />
            循环原声
          </button>
          <button
            disabled={status === 'asking'}
            onClick={() => (status === 'recording' ? stop() : void record())}
          >
            {status === 'recording' ? (
              <>
                <Square />
                停止录音
              </>
            ) : (
              <>
                <Mic />
                {status === 'asking' ? '等待麦克风授权' : clip.voice ? '重新跟读' : '录制跟读'}
              </>
            )}
          </button>
        </div>
        <button className="pr-small" disabled={busy} onClick={remove}>
          <Trash2 />
          删除片段
        </button>
      </div>
      {!replay && <small>音频已更换，请重新导入保存此片段时使用的录音以回放原声。</small>}
      {clip.voice && <audio ref={voice} aria-label="跟读回放" controls onPlay={pause} />}
      <textarea
        aria-label="逐句听写"
        lang="en"
        spellCheck={false}
        rows={2}
        value={clip.text}
        placeholder="写下听到的这句话，交卷后可对照原文。"
        onChange={(e) => update({ text: e.target.value })}
        onSelect={(e) => {
          const { value, selectionStart, selectionEnd } = e.currentTarget
          if (selectionEnd > selectionStart)
            setWord(value.slice(selectionStart, selectionEnd).trim().slice(0, 80))
        }}
      />
      <div className="pr-actions">
        <input
          aria-label="要收藏的单词"
          value={word}
          placeholder="在听写中选词或输入单词"
          lang="en"
          maxLength={80}
          onChange={(e) => setWord(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) collect()
          }}
        />
        <button disabled={!word.trim()} onClick={collect}>
          <BookmarkPlus />
          加入生词本
        </button>
      </div>
      <small>听写和跟读仅保存在本机。每句最多录制 60 秒。</small>
    </>
  )
}
