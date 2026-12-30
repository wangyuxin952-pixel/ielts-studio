import { useEffect, useRef, useState } from 'react'
import { CheckCircle, Headphones, Play, RotateCcw } from 'lucide-react'
import type { DailyUnit } from './dailyTypes'
import { asset } from './dailyAsset'
import { timing } from './dailyTimings'
import type { PaperProps } from './papers'
import { audioScope, stamp, verifyTrack, type Phrase } from './listeningLocal'
import { PhraseReview } from './PhraseReview'
import { TimedPart } from './TimedPart'
import './paperAudio.css'
import './dailyAudio.css'

type Recording = { file: File; duration: number }
type Props = Pick<PaperProps, 'paper' | 'p' | 'attempt' | 'patch'> & {
  unit: DailyUnit
  jump?: { line: number; stamp: number }
}

// Retain the preflight result until the attempt opens. Only original recordings
// are cached here. Cambridge files and personal voice notes stay in IndexedDB.
let latest: { id: string; request: Promise<Recording>; progress: Progress } | undefined
type Progress = { message: string }
async function loadRecording(id: string, progress?: Progress): Promise<Recording> {
  const path = asset(id + '.mp3')
  const expected = timing[id]?.duration
  if (!path || !expected) throw new Error('缺少本节录音信息。')
  async function inspect(response: Response) {
    if (!response.ok) throw new Error('音频下载失败。')
    const file = new File([await response.blob()], id + '.mp3', { type: 'audio/mpeg' })
    const duration = await verifyTrack(file, true)
    if (Math.abs(duration - expected) > 1) throw new Error('音频不完整。')
    return { file, duration }
  }
  // The offline page embeds data URLs. They should never enter Cache Storage.
  const remote = !/^(data|blob):/.test(path)
  let cache: Cache | undefined
  if (remote) {
    try {
      cache = await caches.open('ielts-studio-drills-v1')
      const hit = await cache.match(path)
      if (hit) return await inspect(hit)
    } catch {
      await cache?.delete(path).catch(() => {})
    }
  }
  if (!remote) return inspect(await fetch(path))
  async function download(retry: boolean) {
    const controller = new AbortController()
    const status = (text: string) => {
      if (progress) progress.message = (retry ? '自动重试 · ' : '') + text
    }
    // Allow slow transfers to finish. Cancel only when no bytes arrive for a minute.
    let timer = 0
    function resetTimeout() {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => controller.abort(), 60000)
    }
    status('正在连接录音…')
    resetTimeout()
    try {
      const response = await fetch(path, { signal: controller.signal, cache: retry ? 'reload' : 'default' })
      if (!response.ok || !response.body) throw new Error('音频下载失败。')
      const reader = response.body.getReader()
      const chunks: BlobPart[] = []
      const total = Number(response.headers.get('content-length'))
      let loaded = 0
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        resetTimeout()
        chunks.push(value)
        loaded += value.byteLength
        const size = (loaded / 1048576).toFixed(1) + ' MB'
        status(
          '下载录音 · ' + (total ? Math.min(100, Math.floor((loaded / total) * 100)) + '% · ' : '') + size
        )
      }
      status('正在检查录音…')
      const file = new Blob(chunks, { type: 'audio/mpeg' })
      const result = await inspect(new Response(file))
      if (cache) void cache.put(path, new Response(file)).catch(() => {})
      return result
    } finally {
      window.clearTimeout(timer)
    }
  }
  try {
    return await download(false)
  } catch (error) {
    if (typeof navigator !== 'undefined' && !navigator.onLine) throw error
    return download(true)
  }
}
function recording(id: string) {
  if (latest?.id === id) return latest.request
  const progress = { message: '' }
  const request = loadRecording(id, progress)
  latest = { id, request, progress }
  void request.catch(() => {
    if (latest?.request === request) latest = undefined
  })
  return request
}

function useRecording(id: string, onReady?: (seconds: number) => void) {
  const [state, set] = useState<{ id: string; media?: Recording; failed?: boolean }>()
  const [version, retry] = useState(0)
  const [message, show] = useState('')
  const report = useRef(onReady)
  report.current = onReady
  useEffect(() => {
    let live = true
    report.current?.(0)
    set(undefined)
    show('')
    const req = recording(id)
    const progress = latest?.progress
    const timer = window.setInterval(() => {
      if (live && progress) show(progress.message)
    }, 300)
    req.then(
      (media) => {
        window.clearInterval(timer)
        if (!live) return
        set({ id, media })
        report.current?.(media.duration)
      },
      () => {
        window.clearInterval(timer)
        if (live) set({ id, failed: true })
      }
    )
    return () => {
      window.clearInterval(timer)
      live = false
      report.current?.(0)
    }
  }, [id, version])
  const media = state?.id === id ? state.media : undefined
  const status =
    state?.id === id && state.failed ? (
      <div className="pr-actions">
        <span role="alert" className="pa-alert">
          本节录音未能加载。请检查网络或离线包，再试一次。
        </span>
        <button type="button" onClick={() => retry((v) => v + 1)}>
          重新加载录音
        </button>
      </div>
    ) : (
      <small role="status">
        {message || '正在加载并检查本节录音…'}
        {onReady ? ' · 就绪后才能开始' : ''}
      </small>
    )
  return { media, status, failed: state?.id === id && state.failed }
}

export function DailyAudioCheck({ unit, onReady }: { unit: DailyUnit; onReady: (seconds: number) => void }) {
  const { media, status } = useRecording(unit.id, onReady)
  return (
    <div className="pr-actions pa-audio da-check">
      {media ? (
        <>
          <CheckCircle />
          <strong>录音已就绪 · {stamp(media.duration)}</strong>
          <small>原创脚本 · 合成语音</small>
        </>
      ) : (
        status
      )}
    </div>
  )
}

export function DailyAudio(props: Props) {
  const { unit, paper, p, attempt, patch } = props
  const { media, status, failed } = useRecording(unit.id)
  const timed = attempt.mode === 'timed' && !attempt.done
  useEffect(() => {
    if (timed && failed && !attempt.interrupted) patch({ audioInterrupted: true })
  }, [timed, failed, attempt.interrupted])
  return (
    <section className="pr-panel pa-audio da-audio" aria-label="本节听力录音">
      <div className="pr-row">
        <h3>
          <Headphones />
          {attempt.done ? '逐句精听' : timed ? '限时听力' : '听力练习'}
        </h3>
        <small>原创仿真题 · 合成语音</small>
      </div>
      {!media ? (
        status
      ) : timed ? (
        <TimedPart
          key={attempt.id}
          attempt={{ ...attempt, section: unit.part }}
          patch={patch}
          scope={audioScope(p.userKey, paper.id)}
          file={media.file}
          slice={{ track: 0, start: 0, end: media.duration }}
        />
      ) : (
        <Practice {...props} key={attempt.id} media={media} />
      )}
    </section>
  )
}
export default DailyAudio

function Practice({ unit, paper, p, attempt, jump, media }: { media: Recording } & Props) {
  const audio = useRef<HTMLAudioElement>(null)
  const script = useRef<HTMLDivElement>(null)
  const [loaded, ready] = useState(false)
  const [current, highlight] = useState(-1)
  const [start, markA] = useState(0)
  const [end, markB] = useState<number>()
  const [loop, repeat] = useState(false)
  const [rate, speed] = useState(1)
  const [failed, fail] = useState(false)
  const positions = timing[unit.id].lines
  const source = 'drill:' + unit.id
  const done = !!attempt.done
  useEffect(() => {
    const player = audio.current!
    const url = URL.createObjectURL(media.file)
    player.src = url
    return () => {
      player.pause()
      player.removeAttribute('src')
      player.load()
      URL.revokeObjectURL(url)
    }
  }, [media])
  function play() {
    void audio.current?.play().catch(() => p.notify('浏览器未能自动播放，请点击播放。'))
  }
  function selectRange(a: number, b: number, again: boolean) {
    const player = audio.current
    if (!player || !loaded || a < 0 || a >= b || a >= media.duration) return
    markA(a)
    markB(Math.min(b, media.duration))
    repeat(again)
    player.currentTime = a
    play()
  }
  function listen(index: number) {
    const item = positions[index]
    if (item) selectRange(item[0], item[1], false)
  }
  function replay(phrase: Phrase) {
    if (phrase.source === source) selectRange(phrase.start, phrase.end, true)
  }
  function clear() {
    markB(undefined)
    repeat(false)
  }
  function setA() {
    markA(audio.current?.currentTime || 0)
    clear()
  }
  function setB() {
    const b = audio.current?.currentTime || 0
    if (b - start < 0.25) return p.notify('请在 A 点之后至少 0.25 秒处标记 B 点。')
    selectRange(start, b, true)
  }
  // Evidence jumps are only acted upon in review, after the decoder has loaded.
  useEffect(() => {
    if (!jump || !done || !loaded) return
    const i = jump.line - 1
    listen(i)
    script.current?.children[i]?.scrollIntoView({ block: 'nearest' })
  }, [jump?.stamp, jump?.line, done, loaded])
  useEffect(() => {
    const player = audio.current
    if (!player || end === undefined) return
    const timer = window.setInterval(() => {
      if (player.paused) return
      if (player.currentTime >= end) {
        if (loop) player.currentTime = start
        else player.pause()
      }
    }, 40)
    return () => window.clearInterval(timer)
  }, [start, end, loop])
  return (
    <>
      <audio
        ref={audio}
        controls
        preload="auto"
        aria-label="原创听力音频"
        onLoadedMetadata={() => {
          ready(true)
          fail(false)
        }}
        onError={() => fail(true)}
        onPlay={(e) => {
          const player = e.currentTarget
          player.playbackRate = rate
          if (end !== undefined && (player.currentTime < start || player.currentTime >= end))
            player.currentTime = start
        }}
        onSeeked={(e) => {
          const time = e.currentTarget.currentTime
          if (end !== undefined && (time < start - 0.05 || time > end + 0.15)) clear()
        }}
        onTimeUpdate={(e) => {
          const time = e.currentTarget.currentTime
          if (done) highlight(positions.findIndex(([a, b]) => a <= time && time < b))
        }}
        onEnded={(e) => {
          if (loop && end !== undefined) {
            e.currentTarget.currentTime = start
            play()
          }
        }}
      />
      {failed && (
        <div className="pr-actions">
          <span className="pa-alert" role="alert">
            录音无法播放，请重试。
          </span>
          <button type="button" onClick={() => audio.current?.load()}>
            重新加载
          </button>
        </div>
      )}
      <div className="pr-actions pa-tools">
        <select
          aria-label="听力播放速度"
          value={rate}
          onChange={(e) => {
            speed(+e.target.value)
            if (audio.current) audio.current.playbackRate = +e.target.value
          }}
        >
          {[0.5, 0.75, 0.9, 1, 1.25, 1.5, 2].map((r) => (
            <option key={r} value={r}>
              {r}×
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={!loaded}
          onClick={() => {
            clear()
            if (audio.current) audio.current.currentTime = Math.max(0, audio.current.currentTime - 5)
          }}
        >
          <RotateCcw />
          回退 5 秒
        </button>
        <button type="button" disabled={!loaded} onClick={setA}>
          设 A　{stamp(start, true)}
        </button>
        {end === undefined ? (
          <button type="button" disabled={!loaded} onClick={setB}>
            设 B 并循环
          </button>
        ) : (
          <>
            <button
              type="button"
              className={loop ? 'selected' : ''}
              onClick={() => selectRange(start, end, !loop)}
            >
              {loop ? '改听一遍' : '循环本句'} · B {stamp(end, true)}
            </button>
            <button type="button" onClick={clear}>
              取消选段
            </button>
          </>
        )}
      </div>
      {done && (
        <div className="da-transcript">
          <small>点击时间复听一句，可循环、听写或录制跟读。</small>
          <div className="da-lines" ref={script} role="region" aria-label="听力原文" tabIndex={0}>
            {unit.lines.map((text, index) => {
              const time = positions[index]?.[0]
              const voice = unit.speakers?.[index]
              return (
                <div
                  className="da-line"
                  key={index}
                  aria-current={current === index || undefined}
                  data-picked={end !== undefined && start === time}
                >
                  <button
                    type="button"
                    className="pr-small"
                    disabled={!loaded || time === undefined}
                    aria-label={'复听第 ' + (index + 1) + ' 句'}
                    onClick={() => listen(index)}
                  >
                    <Play />
                    {stamp(time)}
                  </button>
                  <p lang="en">
                    {voice !== undefined && timing[unit.id].voices.length > 1 && (
                      <b>{String.fromCharCode(65 + voice)} · </b>
                    )}
                    {text}
                  </p>
                </div>
              )
            })}
          </div>
        </div>
      )}
      <PhraseReview
        paper={paper}
        p={p}
        attempt={attempt}
        scope={audioScope(p.userKey, paper.id)}
        source={source}
        start={start}
        end={end}
        track={0}
        replay={replay}
        pause={() => audio.current?.pause()}
      />
    </>
  )
}
