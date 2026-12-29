import { useRef, useState, useEffect } from 'react'
import { Play } from 'lucide-react'
import type { PaperProps } from './papers'
import type { Slice } from './partAudio'
import { stamp, type AudioKey } from './listeningLocal'

type Props = Pick<PaperProps, 'attempt' | 'patch'> & { slice: Slice; file: File; scope: AudioKey }

export function TimedPart({ slice, file, scope, attempt, patch }: Props) {
  const audio = useRef<HTMLAudioElement>(null)
  const [manual, request] = useState(false)
  const [playing, show] = useState(false)
  const [error, warn] = useState(false)
  const [position, progress] = useState(0)
  const [seconds, setSeconds] = useState(() =>
    Math.max(0, Math.ceil((attempt.started + 30000 - Date.now()) / 1000))
  )
  const played = !!attempt.values.listenPlayed
  const length = slice.end - slice.start
  const readUntil = attempt.started + 30000
  const update = useRef(patch)
  update.current = patch
  const started = useRef<number | undefined>(attempt.values.listenPartAt)
  const checkpoint = 'ielts-part:' + JSON.stringify([...scope, attempt.id])
  function start() {
    const player = audio.current
    if (!player || played) return
    request(false)
    function seek() {
      player!.onloadedmetadata = null
      const elapsed = started.current ? Math.max(0, (Date.now() - started.current) / 1000) : 0
      if (elapsed < length) player!.currentTime = slice.start + elapsed
    }
    if (player.readyState >= 1) seek()
    else player.onloadedmetadata = seek
    void player.play().catch(() => {
      if (player === audio.current) {
        request(true)
        update.current({ audioInterrupted: true })
      }
    })
  }
  useEffect(() => {
    const player = audio.current
    if (played || !player) return
    let active = true,
      attempted = false
    const source = URL.createObjectURL(file)
    try {
      const previous = Number(localStorage.getItem(checkpoint))
      if (!started.current && previous >= readUntil && previous <= Date.now()) started.current = previous
    } catch {}
    // Returning after the reading period must not reopen the beginning of the test,
    // even if the previous page closed before it could persist a playback event.
    if (!started.current && Date.now() > readUntil) started.current = readUntil
    function finish() {
      if (!active) return
      active = false
      player!.pause()
      update.current({ listenPlayed: true })
      try {
        localStorage.removeItem(checkpoint)
      } catch {}
    }
    function tick() {
      if (!active) return
      const now = Date.now()
      const left = Math.max(0, Math.ceil((readUntil - now) / 1000))
      setSeconds(left)
      if (left) return
      const elapsed = started.current ? Math.max(0, (now - started.current) / 1000) : 0
      if (elapsed >= length || player!.currentTime >= slice.end) return finish()
      if (!attempted) {
        attempted = true
        start()
      }
      progress(Math.min(Math.floor(elapsed), length))
    }
    player.onended = finish
    player.ontimeupdate = tick
    player.src = source
    const timer = window.setInterval(tick, 80)
    document.addEventListener('visibilitychange', tick)
    tick()
    return () => {
      active = false
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
      player.onended = player.ontimeupdate = player.onloadedmetadata = null
      player.pause()
      player.removeAttribute('src')
      player.load()
      URL.revokeObjectURL(source)
    }
  }, [attempt.id, played, file, slice.start, slice.end])
  return (
    <div className="pa-timed">
      <b>Part {attempt.section}</b>
      {played ? (
        <b>本节录音已播完，请检查答案。</b>
      ) : (
        <>
          <audio
            ref={audio}
            aria-label="分节限时音频"
            preload="auto"
            hidden
            onPlaying={() => {
              if (!started.current) {
                const now = Date.now()
                started.current = now
                try {
                  localStorage.setItem(checkpoint, String(now))
                } catch {}
                update.current({ listenPartAt: now })
              }
              show(true)
              request(false)
            }}
            onPause={() => {
              if (audio.current?.currentSrc && started.current && !audio.current.ended) {
                show(false)
                request(true)
              }
            }}
            onError={() => {
              if (audio.current?.currentSrc) {
                warn(true)
                update.current({ audioInterrupted: true })
              }
            }}
          />
          {attempt.values.audioInterrupted && <small>播放曾中断，本次单独统计。</small>}
          {error ? (
            <span className="pa-alert" role="alert">
              播放器无法读取此音轨，请检查录音。
            </span>
          ) : seconds > 0 ? (
            <span>预读题目，{seconds} 秒后自动播放一次</span>
          ) : manual ? (
            <button type="button" className="pr-primary" onClick={start}>
              <Play />
              {started.current ? '恢复播放' : '点击播放'} · 计时中
            </button>
          ) : (
            <span>{playing ? '正在播放 · 仅一遍' : '准备播放…'}</span>
          )}
          <progress aria-label="本节录音进度" max={length} value={position} />
          <span>
            {stamp(position)} / {stamp(length)}
          </span>
        </>
      )}
    </div>
  )
}
