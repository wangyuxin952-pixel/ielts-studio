import { useEffect, useRef, useState } from 'react'
import { ExternalLink, Headphones, Pause, Play, RotateCcw, Trash2, Upload } from 'lucide-react'
import type { PaperProps } from './papers'
import { attachedAudio } from './pdfFiles'
import './paperAudio.css'

type AudioProps = Pick<PaperProps, 'p' | 'paper' | 'attempt' | 'patch'>
type AudioKey = [string, string, string]

// Never write a File, a file name or an object URL to the synced practice state.
function localAudio(key: AudioKey, files?: File[]): Promise<File[]> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('ielts-studio-paper-audio', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('tracks')
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const db = request.result
      try {
        const tx = db.transaction('tracks', files ? 'readwrite' : 'readonly')
        const store = tx.objectStore('tracks')
        const op = files ? (files.length ? store.put(files, key) : store.delete(key)) : store.get(key)
        tx.oncomplete = () => resolve(files || op.result || [])
        tx.onabort = () => reject(tx.error)
      } catch (e) {
        reject(e)
      } finally {
        db.close()
      }
    }
  })
}

const stamp = (value: number) =>
  [Math.floor(value / 60), Math.floor(value % 60)].map((n) => String(n).padStart(2, '0')).join(':')

export default function PaperAudio(props: AudioProps) {
  const scope: AudioKey = [location.pathname.replace(/index\.html$/, ''), props.p.userKey, props.paper.id]
  return <AudioSource {...props} scope={scope} key={JSON.stringify([...scope, props.attempt.id])} />
}

function AudioSource({ scope, ...props }: AudioProps & { scope: AudioKey }) {
  const { paper, attempt } = props
  const [files, setFiles] = useState<File[]>([])
  const [attachment, setAttachment] = useState<Blob>()
  const [loadingSource, setLoadingSource] = useState(!!paper.audioUrl?.startsWith('https://'))
  const [busy, pending] = useState(true)
  const [error, warn] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const timed = attempt.mode === 'timed' && !attempt.done
  const url = paper.audioUrl?.startsWith('https://') ? paper.audioUrl : undefined

  useEffect(() => {
    let active = true
    localAudio(scope)
      .then((items) => {
        if (active) setFiles(items)
      })
      .catch(() => {
        if (active) warn('本机存储不可用。可选择本机录音，本次播放后需重新导入。')
      })
      .finally(() => {
        if (active) pending(false)
      })
    return () => {
      active = false
    }
  }, [scope[0], scope[1], scope[2]])

  useEffect(() => {
    if (!url) return
    let revision = 0
    function load() {
      const current = ++revision
      attachedAudio(props.p.userKey, paper.doc, paper.id)
        .catch(() => undefined)
        .then((blob) => {
          if (current !== revision) return
          setAttachment(blob)
          setLoadingSource(false)
        })
    }
    function changed(e: Event) {
      const detail = (e as CustomEvent).detail
      if (!detail || (detail.owner === props.p.userKey && detail.doc === paper.doc)) load()
    }
    load()
    window.addEventListener('paperfiles', changed)
    return () => {
      revision++
      window.removeEventListener('paperfiles', changed)
    }
  }, [props.p.userKey, paper.doc, paper.id, url])

  async function replace(list: File[]) {
    if (
      list.some(
        (file) =>
          !file.size || (!/^audio\//i.test(file.type) && !/\.(mp3|m4a|aac|wav|ogg|flac)$/i.test(file.name))
      )
    ) {
      warn('请选择非空的音频文件，例如 MP3 或 M4A。')
      return
    }
    if (
      files.length &&
      !confirm(
        list.length
          ? '用新选择的文件替换本套已导入的全部音频？'
          : '从当前浏览器移除这套录音？原文件和作答记录会保留。'
      )
    )
      return
    list.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN', { numeric: true }))
    warn('')
    pending(true)
    try {
      await localAudio(scope, list)
      setFiles(list)
    } catch {
      if (list.length) {
        setFiles(list)
        warn('未能保存到本机。本次可正常播放，重新打开后请再次导入。')
      } else warn('未能清除本机音频，请检查浏览器存储权限后重试。')
    } finally {
      pending(false)
    }
  }

  return (
    <section className="pr-panel pa-audio" aria-label="听力录音">
      <div className="pr-row">
        <div className="pr-actions">
          <h3>
            <Headphones />{' '}
            {files.length ? '本机录音' : attachment ? '资料包录音' : url ? '官方录音' : '听力录音'}
          </h3>
          <span className="pr-tag">{timed ? '限时模拟' : attempt.done ? '复盘精听' : '自由精听'}</span>
        </div>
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
            disabled={busy}
            className={!files.length && !url ? 'pr-primary' : 'pr-small'}
            onClick={() => input.current?.click()}
          >
            <Upload /> {files.length ? '更换音频' : '导入音频'}
          </button>
          {!!files.length && (
            <button className="pr-small" disabled={busy} onClick={() => void replace([])}>
              <Trash2 /> 移除音频
            </button>
          )}
        </div>
      </div>
      {!url && !files.length && !busy && (
        <p>这套教材 PDF 不含录音。请导入对应试卷的整段音频，或一次选择多段录音。</p>
      )}
      {busy || loadingSource ? (
        <small role="status">正在读取本机音频…</small>
      ) : (
        (!!files.length || !!url) && (
          <Player
            {...props}
            files={files}
            url={url}
            attachment={attachment}
            key={timed ? 'timed' : 'study'}
            checkpoint={'ielts-listening:' + JSON.stringify(scope)}
          />
        )
      )}
      {error && (
        <p className="pa-alert" role="alert">
          {error}
        </p>
      )}
      <small>导入的音频按文件名顺序播放，仅保存在本机当前账号下，不上传或同步。</small>
    </section>
  )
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
}: AudioProps & { files: File[]; url?: string; attachment?: Blob; checkpoint: string }) {
  const timed = attempt.mode === 'timed' && !attempt.done
  const played = timed && !!attempt.values.listenPlayed
  const [track, setTrack] = useState(() => {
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
  const resume = useRef(timed ? savedPosition(checkpoint, attempt.id, track) : 0)
  const file = files[track]
  const [online, fallback] = useState(false)
  const blob = file || (!online && attachment)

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
    setA(0)
    setB(undefined)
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
    if (!player || b === undefined) return
    const handle = window.setInterval(() => {
      if (!player.paused && (player.currentTime >= b || player.currentTime < a - 0.05)) player.currentTime = a
    }, 40)
    return () => window.clearInterval(handle)
  }, [a, b])

  function play() {
    audio.current?.play().catch(() => p.notify('无法开始播放，请重试或更换录音。'))
  }
  function loop() {
    const player = audio.current
    if (!player) return
    if (player.currentTime < a + 0.25) return p.notify('请把 B 点设在 A 点之后至少 0.25 秒。')
    setB(player.currentTime)
    player.currentTime = a
    play()
  }
  function ended() {
    if (b !== undefined && audio.current) {
      audio.current.currentTime = a
      play()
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
        (files.length > 1 && !timed ? (
          <select aria-label="选择录音片段" value={track} onChange={(e) => setTrack(Number(e.target.value))}>
            {files.map((f, i) => (
              <option key={i} value={i}>
                {i + 1} / {files.length} · {f.name}
              </option>
            ))}
          </select>
        ) : (
          <b className="pa-caption">
            {track + 1} / {files.length} · {file.name}
          </b>
        ))}
      {!played && (
        <audio
          ref={audio}
          aria-label="听力音频"
          controls={!timed}
          preload={blob ? 'auto' : 'none'}
          onLoadedMetadata={(e) => {
            const el = e.currentTarget
            setDuration(Number.isFinite(el.duration) ? el.duration : 0)
            el.playbackRate = rate
            if (resume.current > 0) {
              if (resume.current < el.duration) el.currentTime = resume.current
              resume.current = 0
            }
          }}
          onTimeUpdate={(e) => {
            if (!timed || e.currentTarget.ended) return
            const t = Math.floor(e.currentTarget.currentTime)
            if (t !== seconds) {
              setSeconds(t)
              savePosition(t)
            }
          }}
          onPlay={(e) => {
            setPlaying(true)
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
              if (audio.current) audio.current.currentTime = Math.max(0, audio.current.currentTime - 5)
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
            设 A　{stamp(a)}
          </button>
          {b === undefined ? (
            <button disabled={!duration} onClick={loop}>
              设 B 并循环
            </button>
          ) : (
            <button className="selected" onClick={() => setB(undefined)}>
              B　{stamp(b)} · 取消循环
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
    </>
  )
}
