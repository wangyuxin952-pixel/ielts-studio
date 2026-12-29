import { useEffect, useRef, useState } from 'react'
import { ExternalLink, Headphones, Pause, Play, RotateCcw, Trash2, Upload } from 'lucide-react'
import type { Paper, PaperProps } from './papers'
import { attachedAudio, paperFile } from './pdfFiles'
import {
  audioScope,
  localAudio,
  replaceAudio,
  stamp,
  verifyTrack,
  type AudioKey,
  type Phrase,
} from './listeningLocal'
import { PartEditor } from './PartEditor'
import { TimedPart } from './TimedPart'
import { readConfig, validSlice, identity, type Slice } from './partAudio'
import { PhraseReview } from './PhraseReview'
import './paperAudio.css'

type AudioProps = Pick<PaperProps, 'p' | 'paper' | 'attempt' | 'patch'>
type CheckProps = { owner: string; paper: Paper; onReady: (ready: boolean) => void }
type SourceProps = {
  scope: AudioKey
  paper: Paper
  showParts?: boolean
  target?: number
  onPartReady?: (seconds: number) => void
} & ({ session: AudioProps; onReady?: never } | { session?: never; onReady: CheckProps['onReady'] })

export async function audioCount(owner: string, paper: Paper): Promise<number> {
  if (paper.kind !== 'listening') return 0
  const files = await localAudio(audioScope(owner, paper.id))
  if (files.length || !paper.audioUrl) return files.length
  return (await paperFile(owner, paper.doc))?.audio?.[paper.id]?.size ? 1 : 0
}

export function SoundCheck({ owner, paper, onReady, showParts }: CheckProps & { showParts?: boolean }) {
  const scope = audioScope(owner, paper.id)
  return (
    <AudioSource
      paper={paper}
      scope={scope}
      onReady={onReady}
      showParts={showParts}
      key={JSON.stringify(scope)}
    />
  )
}

const ignoreReady = () => {}
export function PartCheck({
  owner,
  paper,
  section,
  onReady,
}: Omit<CheckProps, 'onReady'> & { section: number; onReady: (seconds: number) => void }) {
  const scope = audioScope(owner, paper.id)
  return (
    <AudioSource
      key={JSON.stringify([...scope, section])}
      paper={paper}
      scope={scope}
      target={section}
      onReady={ignoreReady}
      onPartReady={onReady}
    />
  )
}

export default function PaperAudio(props: AudioProps) {
  const scope = audioScope(props.p.userKey, props.paper.id)
  return (
    <AudioSource
      session={props}
      paper={props.paper}
      scope={scope}
      key={JSON.stringify([...scope, props.attempt.id])}
    />
  )
}

function AudioSource({ scope, session, onReady, paper, showParts, target, onPartReady }: SourceProps) {
  const [configuring, configure] = useState(false)
  const partReady = useRef(onPartReady)
  partReady.current = onPartReady
  const owner = scope[1]
  const timed = session?.attempt.mode === 'timed' && !session.attempt.done
  const url = paper.audioUrl?.startsWith('https://') ? paper.audioUrl : undefined
  const [files, setFiles] = useState<File[]>([])
  const [attachment, setAttachment] = useState<Blob>()
  const [busy, pending] = useState(true)
  const [blocked, block] = useState(false)
  const [error, warn] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const checked = useRef(onReady)
  checked.current = onReady
  useEffect(() => {
    let revision = 0
    async function load() {
      const current = ++revision
      checked.current?.(false)
      partReady.current?.(0)
      pending(true)
      block(false)
      try {
        const items = await localAudio(scope).catch(() => {
          if (current === revision) warn('本机音频库不可用，请检查浏览器存储权限。')
          return []
        })
        const blob =
          !items.length && url
            ? await attachedAudio(owner, paper.doc, paper.id).catch(() => undefined)
            : undefined
        if (current !== revision) return
        setFiles(items)
        setAttachment(blob)
        // Old imports predate decoder checks. Verify every additional track
        // before offering the first track for an actual playback test.
        if (checked.current && !target) {
          for (const file of items.slice(1)) {
            if (current !== revision) return
            await verifyTrack(file)
          }
        }
        if (current === revision) pending(false)
      } catch (e) {
        if (current !== revision) return
        warn(e instanceof Error ? e.message : '请检查本套录音。')
        // Keep the broken set removable. Falling back to the URL here would
        // check different audio from the files used during the timed run.
        block(true)
        pending(false)
      }
    }
    function changed(e: Event) {
      const detail = (e as CustomEvent).detail
      if (!detail || (detail.owner === owner && detail.doc === paper.doc && !detail.audioOnly)) void load()
    }
    void load()
    window.addEventListener('paperfiles', changed)
    return () => {
      revision++
      checked.current?.(false)
      partReady.current?.(0)
      window.removeEventListener('paperfiles', changed)
    }
  }, [owner, paper.doc, paper.id, url])

  async function replace(list: File[]) {
    if (timed || busy) return
    if (
      files.length &&
      !confirm(
        list.length
          ? '替换本套全部录音并清除分节设置？作答记录会保留。'
          : '从当前浏览器移除这套录音？原文件和作答记录会保留。'
      )
    )
      return
    list.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN', { numeric: true }))
    checked.current?.(false)
    partReady.current?.(0)
    warn('')
    pending(true)
    try {
      for (const file of list) {
        if (!file.size || (!/^audio\//i.test(file.type) && !/\.(mp3|m4a|aac|wav|ogg|flac)$/i.test(file.name)))
          throw new Error('请选择非空的音频文件，例如 MP3 或 M4A。')
        await verifyTrack(file)
      }
      try {
        await replaceAudio(scope, list)
        window.dispatchEvent(
          new CustomEvent('paperfiles', { detail: { owner, doc: paper.doc, audioOnly: true } })
        )
      } catch {
        if (!list.length || onReady) {
          warn(
            list.length
              ? '录音保存失败，请检查本机存储空间和权限，或使用自由练习。'
              : '未能清除本机音频，请检查浏览器存储权限后重试。'
          )
          return
        }
        warn('未能保存到本机。本次可正常播放，重新打开后请再次导入。')
      }
      setAttachment(
        !list.length && url
          ? await attachedAudio(owner, paper.doc, paper.id).catch(() => undefined)
          : undefined
      )
      setFiles(list)
      block(false)
    } catch (e) {
      warn((e instanceof Error ? e.message : '请检查录音文件。') + (files.length ? '原录音已保留。' : ''))
    } finally {
      pending(false)
    }
  }

  return (
    <section className="pr-panel pa-audio" aria-label={onReady ? '考前试听' : '听力录音'}>
      <div className="pr-row">
        <div className="pr-actions">
          <h3>
            <Headphones />{' '}
            {onReady
              ? '考前试听'
              : files.length
                ? '本机录音'
                : attachment
                  ? '资料包录音'
                  : url
                    ? '官方录音'
                    : '听力录音'}
          </h3>
          <span className="pr-tag">
            {onReady ? '不计时' : timed ? '限时模拟' : session.attempt.done ? '复盘精听' : '自由精听'}
          </span>
        </div>
        {!timed && (
          <div className="pr-actions">
            {url && (
              <a target="_blank" rel="noopener noreferrer" href={url}>
                打开官方音频 <ExternalLink />
              </a>
            )}
            <input
              hidden
              type="file"
              multiple
              accept="audio/*,.mp3,.m4a"
              ref={input}
              aria-label="选择本套听力音频"
              onChange={(e) => {
                const items = Array.from(e.currentTarget.files || [])
                e.currentTarget.value = ''
                if (items.length) void replace(items)
              }}
            />
            <button
              type="button"
              disabled={busy}
              className={!files.length && !url ? 'pr-primary' : 'pr-small'}
              onClick={() => input.current?.click()}
            >
              <Upload /> {files.length ? '更换音频' : '导入音频'}
            </button>
            {!!files.length && (
              <button type="button" className="pr-small" disabled={busy} onClick={() => void replace([])}>
                <Trash2 /> 移除音频
              </button>
            )}
          </div>
        )}
      </div>
      {busy ? (
        <small role="status">正在检查录音…</small>
      ) : blocked ? (
        <p>请更换或移除当前录音，再重新试听。</p>
      ) : !files.length && (!url || !!target || !!session?.attempt.section) ? (
        <p>
          {timed
            ? '本机缺少本套录音，请回到考前试听检查录音。'
            : '请导入本套试卷的整段录音，或一次选择多段录音。'}
        </p>
      ) : target ? (
        <PartEditor scope={scope} files={files} paper={paper} target={target} onReady={onPartReady} />
      ) : onReady ? (
        <>
          <Preview files={files} url={url} attachment={attachment} onReady={onReady} />
          {showParts && files.length > 0 && (
            <>
              <button
                className="pr-small pa-editor-toggle"
                aria-expanded={configuring}
                type="button"
                onClick={() => configure(!configuring)}
              >
                {configuring ? '收起分节设置' : '分节设置 · 按 Part 练习'}
              </button>
              {configuring && <PartEditor scope={scope} files={files} paper={paper} />}
            </>
          )}
        </>
      ) : session.attempt.section ? (
        <PartSession {...session} files={files} scope={scope} key={timed ? 'timed' : 'study'} />
      ) : (
        <Player
          {...session}
          scope={scope}
          files={files}
          url={url}
          attachment={attachment}
          key={timed ? 'timed' : 'study'}
          checkpoint={'ielts-listening:' + JSON.stringify(scope)}
        />
      )}
      {error && (
        <p className="pa-alert" role="alert">
          {error}
        </p>
      )}
      {!timed && <small>导入的音频按文件名顺序播放，仅保存在本机当前账号下，不上传或同步。</small>}
    </section>
  )
}

function Preview({
  files,
  url,
  attachment,
  onReady,
}: {
  files: File[]
  url?: string
  attachment?: Blob
  onReady: CheckProps['onReady']
}) {
  const audio = useRef<HTMLAudioElement>(null)
  const [state, setState] = useState<'idle' | 'loading' | 'playing' | 'ready' | 'failed'>('idle')
  const blob = files[0] || attachment
  useEffect(() => {
    if (state !== 'loading') return
    const timeout = window.setTimeout(() => {
      audio.current?.pause()
      setState('failed')
    }, 12000)
    return () => window.clearTimeout(timeout)
  }, [state])
  useEffect(() => {
    const player = audio.current!
    const src = blob ? URL.createObjectURL(blob) : url!
    player.src = src
    return () => {
      player.pause()
      player.removeAttribute('src')
      player.load()
      if (blob) URL.revokeObjectURL(src)
    }
  }, [blob, url])
  function fail() {
    if (!audio.current) return
    setState('failed')
    onReady(false)
  }
  function start() {
    const player = audio.current!
    if (state === 'playing') return player.pause()
    if (state === 'failed') player.load()
    onReady(false)
    player.currentTime = 0
    setState('loading')
    void player.play().catch(fail)
  }
  return (
    <>
      <small className="pa-caption">
        {files.length
          ? '本机共 ' + files.length + ' 段 · ' + files[0].name
          : attachment
            ? '资料包录音'
            : '官方在线录音'}
      </small>
      <audio
        ref={audio}
        hidden
        preload="none"
        aria-label="试听音频"
        onError={fail}
        onPlaying={() => {
          setState('playing')
          onReady(true)
        }}
        onPause={() => setState((prev) => (prev === 'playing' ? 'ready' : prev))}
        onTimeUpdate={(e) => {
          if (e.currentTarget.currentTime >= 5) e.currentTarget.pause()
        }}
      />
      <div className="pr-actions">
        <button type="button" disabled={state === 'loading'} onClick={start}>
          {state === 'playing' ? (
            <>
              <Pause />
              停止试听
            </>
          ) : (
            <>
              <Play />
              {state === 'ready' ? '再次试听' : '试听 5 秒'}
            </>
          )}
        </button>
        {state === 'failed' ? (
          <p role="alert" className="pa-alert">
            录音未能播放，请重试或更换音频。
          </p>
        ) : (
          <small role="status">
            {state === 'loading'
              ? '正在加载…'
              : state === 'ready' || state === 'playing'
                ? '录音可播放。请确认音量和试卷是否正确。'
                : '请先试听，确认能听到声音后再开始限时训练。'}
          </small>
        )}
      </div>
    </>
  )
}

function PartSession(props: AudioProps & { scope: AudioKey; files: File[] }) {
  const { files, scope, attempt } = props
  const [slice, range] = useState<Slice | null>()
  const [revision, refresh] = useState(0)
  const part = attempt.section!
  const timed = attempt.mode === 'timed' && !attempt.done
  useEffect(() => {
    let active = true
    range(undefined)
    async function check() {
      const current = await readConfig(scope, files)
      const s = current.parts[part]
      if (!s || !files[s.track]) return null
      const lengths = files.map(() => 0)
      lengths[s.track] = await verifyTrack(files[s.track], true)
      return validSlice(s, lengths) ? s : null
    }
    void check()
      .catch(() => null)
      .then((s) => {
        if (active) range(s)
      })
    return () => {
      active = false
    }
  }, [files, scope[0], scope[1], scope[2], part, revision])
  useEffect(() => {
    if (timed && slice === null && !attempt.interrupted) props.patch({ audioInterrupted: true })
  }, [timed, slice, attempt.interrupted])
  if (slice === undefined) return <small>正在检查分节录音…</small>
  if (!slice)
    return timed ? (
      <p role="alert" className="pa-alert">
        本机没有可用的 Part {part} 录音，请回到本卷分节设置核对录音范围。
      </p>
    ) : (
      <PartEditor
        paper={props.paper}
        files={files}
        scope={scope}
        target={part}
        onReady={(seconds) => {
          if (seconds) refresh((v) => v + 1)
        }}
      />
    )
  if (timed)
    return (
      <TimedPart
        attempt={attempt}
        file={files[slice.track]}
        slice={slice}
        patch={props.patch}
        scope={scope}
      />
    )
  return <Player {...props} segment={slice} checkpoint={'ielts-listening:' + JSON.stringify(scope)} />
}

// Only the numeric position of the most recent timed run is checkpointed locally.
function savedPosition(key: string, id: string, track: number) {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || 'null')
    if (saved?.id === id && saved?.track === track && Number.isFinite(saved.seconds) && saved.seconds >= 0)
      return saved.seconds as number
  } catch {}
  return 0
}

function Player({
  attempt,
  patch,
  p,
  files,
  url,
  attachment,
  checkpoint,
  scope,
  paper,
  segment,
}: AudioProps & {
  scope: AudioKey
  files: File[]
  url?: string
  attachment?: Blob
  checkpoint: string
  segment?: Slice
}) {
  const origin = segment?.start ?? 0
  const timed = attempt.mode === 'timed' && !attempt.done
  const played = timed && !!attempt.values.listenPlayed
  const [track, setTrack] = useState(() => {
    if (segment) return segment.track
    const index = attempt.values.listenTrack
    return timed && Number.isInteger(index) && index >= 0 && index < files.length ? index : 0
  })
  const [rate, setRate] = useState(1)
  const [seconds, setSeconds] = useState(0)
  const [duration, setDuration] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [error, setError] = useState(false)
  const [a, setA] = useState(0)
  const [b, setB] = useState<number>()
  const audio = useRef<HTMLAudioElement>(null)
  const advance = useRef(false)
  const pendingClip = useRef<Phrase | null>(null)
  const resume = useRef(timed ? savedPosition(checkpoint, attempt.id, track) : 0)
  const file = files[track]
  const [online, fallback] = useState(false)
  const blob = file || (!online && attachment)
  const source = files.length ? identity(files) : url || ''
  function replay(item: Phrase) {
    if (timed || !audio.current || item.source !== source) return
    if (segment && (item.track !== track || item.start < segment.start || item.end > segment.end + 0.001)) {
      p.notify('请到整卷复盘播放其他时段的片段。')
      return
    }
    if (item.track !== track) {
      pendingClip.current = item
      advance.current = true
      resume.current = item.start
      setTrack(item.track)
      return
    }
    setA(item.start)
    setB(item.end)
    audio.current.currentTime = item.start
    play()
  }

  function savePosition(t: number) {
    try {
      localStorage.setItem(checkpoint, JSON.stringify({ id: attempt.id, track, seconds: t }))
    } catch {}
  }

  useEffect(() => {
    const player = audio.current
    if (!player || played) return
    const src = blob ? URL.createObjectURL(blob) : url
    if (!src) return
    setPlaying(false)
    setError(false)
    setDuration(0)
    setSeconds(Math.floor(resume.current))
    setA(pendingClip.current?.start ?? origin)
    setB(pendingClip.current?.end)
    pendingClip.current = null
    player.src = src
    if (advance.current) {
      advance.current = false
      player.play().catch(() => p.notify('请点播放继续下一段。'))
    }
    return () => {
      if (timed && !player.ended && player.currentTime > 0) savePosition(player.currentTime)
      player.pause()
      player.removeAttribute('src')
      player.load()
      if (blob) URL.revokeObjectURL(src)
    }
  }, [blob, url, played])

  useEffect(() => {
    const player = audio.current
    if (!player || (b === undefined && !segment)) return
    const handle = window.setInterval(() => {
      if (player.paused) return
      if (b !== undefined && (player.currentTime >= b || player.currentTime < a - 0.05))
        player.currentTime = a
      else if (segment && player.currentTime >= segment.end) {
        player.pause()
        player.currentTime = origin
        setSeconds(0)
      }
    }, 40)
    return () => window.clearInterval(handle)
  }, [a, b, segment])

  function play() {
    audio.current?.play().catch(() => p.notify('无法开始播放，请重试或更换录音。'))
  }
  function loop() {
    const player = audio.current
    if (!player) return
    if (player.currentTime < a + 0.25) return p.notify('请把 B 点设在 A 点之后至少 0.25 秒。')
    setB(segment ? Math.min(segment.end, player.currentTime) : player.currentTime)
    player.currentTime = a
    play()
  }
  function ended() {
    if (b !== undefined && audio.current) {
      audio.current.currentTime = a
      play()
    } else if (segment && audio.current) {
      audio.current.pause()
      audio.current.currentTime = origin
      setSeconds(0)
    } else if (track + 1 < files.length) {
      advance.current = true
      resume.current = 0
      setTrack(track + 1)
      if (timed) patch({ listenTrack: track + 1 })
    } else if (timed) {
      patch({ listenPlayed: true })
    }
  }
  function restart() {
    if (!confirm('仅当播放故障时使用。重新从第一段播放，考试计时会继续。确定重新播放吗？')) return
    resume.current = 0
    setError(false)
    setPlaying(false)
    setSeconds(0)
    savePosition(0)
    setTrack(0)
    patch({ listenTrack: 0, listenPlayed: false })
    if (audio.current) {
      audio.current.pause()
      audio.current.load()
    }
  }

  return (
    <>
      {file &&
        (files.length > 1 && !timed && !segment ? (
          <select aria-label="选择录音片段" value={track} onChange={(e) => setTrack(Number(e.target.value))}>
            {files.map((f, i) => (
              <option key={i} value={i}>
                {i + 1} / {files.length} · {f.name}
              </option>
            ))}
          </select>
        ) : (
          <b className="pa-caption">
            {segment ? 'Part ' + attempt.section + ' · ' : ''}
            {track + 1} / {files.length} · {file.name}
          </b>
        ))}
      {!played && (
        <audio
          ref={audio}
          aria-label="听力音频"
          controls={!timed && !segment}
          hidden={!!segment}
          preload={blob ? 'auto' : 'none'}
          onLoadedMetadata={(e) => {
            const el = e.currentTarget
            setDuration(segment ? segment.end - origin : Number.isFinite(el.duration) ? el.duration : 0)
            if (segment) el.currentTime = origin
            el.playbackRate = rate
            if (resume.current > 0) {
              if (resume.current < el.duration) el.currentTime = resume.current
              resume.current = 0
            }
          }}
          onTimeUpdate={(e) => {
            if (segment) {
              const player = e.currentTarget
              if (player.currentTime >= segment.end && !player.paused && !player.ended) ended()
              setSeconds(Math.max(0, player.currentTime - origin))
              return
            }
            if (!timed || e.currentTarget.ended) return
            const t = Math.floor(e.currentTarget.currentTime)
            if (t !== seconds) {
              setSeconds(t)
              savePosition(t)
            }
          }}
          onPlay={(e) => {
            setPlaying(true)
            if (
              segment &&
              (e.currentTarget.currentTime < origin || e.currentTarget.currentTime >= segment.end)
            )
              e.currentTarget.currentTime = origin
            if (b !== undefined && (e.currentTarget.currentTime >= b || e.currentTarget.currentTime < a))
              e.currentTarget.currentTime = a
          }}
          onPause={() => setPlaying(false)}
          onError={() => {
            setPlaying(false)
            setError(true)
          }}
          onEnded={ended}
        />
      )}
      {segment && (
        <div className="pa-timed">
          <button
            disabled={!duration}
            type="button"
            onClick={() => (playing ? audio.current?.pause() : play())}
          >
            {playing ? (
              <>
                <Pause />
                暂停
              </>
            ) : (
              <>
                <Play />
                播放本节
              </>
            )}
          </button>
          <input
            type="range"
            min={0}
            max={duration}
            step={0.1}
            aria-label="本节播放位置"
            value={Math.min(duration, seconds)}
            onChange={(e) => {
              if (!audio.current) return
              setB(undefined)
              setSeconds(+e.target.value)
              audio.current.currentTime = origin + +e.target.value
            }}
          />
          <span>
            {stamp(seconds)} / {stamp(duration)}
          </span>
        </div>
      )}
      {error && (
        <p role="alert" className="pa-alert">
          {blob
            ? '本机录音无法播放，请更换为浏览器支持的 MP3 或 M4A 文件。'
            : '官方录音暂时无法加载。可打开官方音频下载后导入，或检查网络后重试。'}
        </p>
      )}
      {timed ? (
        <>
          <div className="pa-timed">
            {played ? (
              <b>录音已播完，交卷后可反复精听。</b>
            ) : (
              <>
                <button
                  className="pr-primary"
                  disabled={error}
                  onClick={() => (playing ? audio.current?.pause() : play())}
                >
                  {playing ? (
                    <>
                      <Pause />
                      暂停
                    </>
                  ) : (
                    <>
                      <Play />
                      {seconds > 0 ? '继续播放' : '开始播放'}
                    </>
                  )}
                </button>
                <progress aria-label="录音进度" max={duration || 1} value={duration ? seconds : 0} />
                <span>
                  {stamp(seconds)} / {duration ? stamp(duration) : '--:--'}
                </span>
              </>
            )}
            <button className="pr-small" onClick={restart}>
              <RotateCcw />
              故障重播
            </button>
          </div>
          {!played && <small>限时模式按原速顺序播放一遍。暂停录音时，考试仍在计时。</small>}
        </>
      ) : (
        <div className="pr-actions pa-tools">
          <select
            value={rate}
            aria-label="听力播放速度"
            onChange={(e) => {
              setRate(+e.target.value)
              if (audio.current) audio.current.playbackRate = +e.target.value
            }}
          >
            {[0.5, 0.75, 0.9, 1, 1.25, 1.5, 2].map((n) => (
              <option key={n} value={n}>
                {n}×
              </option>
            ))}
          </select>
          <button
            disabled={!duration}
            onClick={() => {
              if (audio.current) audio.current.currentTime = Math.max(origin, audio.current.currentTime - 5)
            }}
          >
            <RotateCcw />
            回退 5 秒
          </button>
          <button
            disabled={!duration}
            onClick={() => {
              setA(audio.current?.currentTime || 0)
              setB(undefined)
            }}
          >
            设 A　{stamp(a - origin, true)}
          </button>
          {b === undefined ? (
            <button disabled={!duration} onClick={loop}>
              设 B 并循环
            </button>
          ) : (
            <button className="selected" onClick={() => setB(undefined)}>
              B　{stamp(b - origin, true)} · 取消循环
            </button>
          )}
          {error && attachment && !file && !online && (
            <button onClick={() => fallback(true)}>改用官网录音</button>
          )}
          {error && (
            <button
              onClick={() => {
                setError(false)
                audio.current?.load()
                play()
              }}
            >
              重新加载
            </button>
          )}
        </div>
      )}
      {!timed && (
        <PhraseReview
          p={p}
          attempt={attempt}
          paper={paper}
          scope={scope}
          source={source}
          start={a}
          end={b}
          track={track}
          replay={replay}
          pause={() => audio.current?.pause()}
        />
      )}
    </>
  )
}
