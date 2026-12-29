import { useEffect, useRef, useState } from 'react'
import { Check, Pause, Play, SlidersHorizontal } from 'lucide-react'
import type { Paper } from './papers'
import { verifyTrack, type AudioKey } from './listeningLocal'
import {
  numbers,
  readConfig,
  saveConfig,
  completePart,
  timeInput,
  timeText,
  validation,
  type Boundaries,
  type Slice,
} from './partAudio'

type Props = {
  paper: Paper
  scope: AudioKey
  files: File[]
  target?: number
  onReady?: (seconds: number) => void
}
type Fields = { track: number; start: string; end: string }
type Draft = Record<number, Fields>
type Stored = Awaited<ReturnType<typeof readConfig>>

export function PartEditor(props: Props) {
  const { paper, scope, files, target, onReady } = props
  const [data, load] = useState<{ config: Stored; lengths: number[] }>()
  const [error, warn] = useState('')
  const live = useRef(onReady)
  live.current = onReady
  useEffect(() => {
    let active = true
    live.current?.(0)
    warn('')
    load(undefined)
    async function prepare() {
      const config = await readConfig(scope, files)
      const lengths = []
      for (const f of files) {
        if (!active) return
        lengths.push(await verifyTrack(f, true))
      }
      if (!active) return
      load({ config, lengths })
    }
    void prepare().catch((e) => {
      if (active) warn(e instanceof Error ? e.message : '本机无法读取音轨，请重新导入。')
    })
    return () => {
      active = false
      live.current?.(0)
    }
  }, [files, scope[0], scope[1], scope[2], target])
  if (target && !completePart(paper, target))
    return <p className="pa-alert">本节题目不完整，不能开始分节测验。</p>
  if (error)
    return (
      <p role="alert" className="pa-alert">
        {error}
      </p>
    )
  return data ? <Editor {...props} {...data} /> : <small>正在检查分节录音…</small>
}

function Editor({
  paper,
  scope,
  files,
  target,
  onReady,
  config,
  lengths,
}: Props & { config: Stored; lengths: number[] }) {
  const [record, committed] = useState(config)
  const [open, toggle] = useState(!target || !config.parts[target])
  const automatic = files.length === 4
  const [fields, change] = useState<Draft>(() => {
    const draft: Draft = {}
    for (const n of numbers) {
      const old = config.parts[n]
      if (old) draft[n] = { track: old.track, start: timeText(old.start), end: timeText(old.end) }
      else if (automatic && !Object.keys(config.parts).length && completePart(paper, n)) {
        draft[n] = { track: n - 1, start: '00:00', end: timeText(lengths[n - 1]) }
      }
    }
    return draft
  })
  const [n, select] = useState(target || numbers.find((i) => completePart(paper, i)) || 1)
  const [error, warn] = useState('')
  const [busy, wait] = useState(false)
  const [message, status] = useState('')
  const [preview, test] = useState<'idle' | 'playing' | 'ok' | 'failed'>('idle')
  const audio = useRef<HTMLAudioElement>(null)
  const active = fields[n] || { track: 0, start: '', end: '' }
  const range = (target && record.parts[target]) || undefined
  const track = open ? active.track : (range?.track ?? 0)
  const source = files[track]
  const limit = useRef<number | undefined>(undefined)
  const dirty = useRef(false)
  const parts: Boundaries = {}
  for (const k of numbers) {
    const item = fields[k]
    if (item) parts[k] = { track: item.track, start: timeInput(item.start), end: timeInput(item.end) }
  }
  useEffect(() => {
    const player = audio.current
    if (!source || !player) return
    const url = URL.createObjectURL(source)
    player.src = url
    return () => {
      player.onloadedmetadata = null
      player.pause()
      player.removeAttribute('src')
      player.load()
      URL.revokeObjectURL(url)
    }
  }, [source, open])

  function edit(next?: Fields) {
    audio.current?.pause()
    limit.current = undefined
    test('idle')
    onReady?.(0)
    warn('')
    status('')
    const copy = { ...fields }
    if (next) copy[n] = next
    else delete copy[n]
    dirty.current = true
    change(copy)
  }
  function selectPart(next: number) {
    audio.current?.pause()
    limit.current = undefined
    test('idle')
    select(next)
    warn('')
    status('')
  }
  async function save() {
    const problem = validation(parts, lengths)
    if (problem) return warn(problem)
    if (target && !parts[target]) return warn('请先为 Part ' + target + ' 设置音轨和起止时间。')
    audio.current?.pause()
    limit.current = undefined
    wait(true)
    warn('')
    test('idle')
    try {
      const saved = await saveConfig(scope, paper, files, record.revision, parts, lengths)
      committed(saved)
      dirty.current = false
      status('已保存 ' + Object.keys(parts).length + ' 节，换录音后需重新确认。')
      if (target) toggle(false)
    } catch (e) {
      warn(e instanceof Error ? e.message : '保存失败，请检查本机存储权限。')
    } finally {
      wait(false)
    }
  }

  function stopped() {
    if (limit.current !== undefined) {
      limit.current = undefined
      test((s) => (s === 'playing' ? 'ok' : s))
    }
  }
  function fail() {
    test('failed')
    limit.current = undefined
    onReady?.(0)
  }
  function listen(value: Slice) {
    const el = audio.current
    if (!el || !source) return
    if (preview === 'playing') {
      el.pause()
      return
    }
    if (preview === 'failed') el.load()
    const reason = validation({ [n]: value }, lengths)
    if (reason) return warn(reason)
    warn('')
    onReady?.(0)
    if (el.readyState >= 1) el.currentTime = value.start
    else
      el.onloadedmetadata = () => {
        el.onloadedmetadata = null
        el.currentTime = value.start
      }
    limit.current = Math.min(value.end, value.start + 3)
    void el.play().catch(fail)
  }
  function mark(which: 'start' | 'end') {
    const seconds = audio.current?.currentTime ?? 0
    edit({ ...active, [which]: timeText(seconds) })
  }
  const used = numbers.filter((i) => !!fields[i])
  return (
    <div className="part-editor">
      {open ? (
        <>
          <div className="pr-row">
            <strong>按 Part 划分录音</strong>
            <small>
              {automatic
                ? '按文件名排序，请核对四节顺序和范围后保存。'
                : '一条音轨可划为多节。设置需要的部分即可。'}
            </small>
          </div>
          <div className="part-index">
            {numbers.map((i) => (
              <button
                key={i}
                type="button"
                aria-pressed={n === i}
                disabled={busy || !completePart(paper, i)}
                onClick={() => selectPart(i)}
              >
                <b>Part {i}</b>
                <small>
                  {!completePart(paper, i) ? '缺题' : fields[i] ? '音轨 ' + (fields[i].track + 1) : '未设置'}
                </small>
              </button>
            ))}
          </div>
          <label className="part-line">
            Part {n} 使用的音轨
            <select
              disabled={busy}
              value={active.track}
              onChange={(e) => {
                const i = Number(e.target.value)
                edit({ track: i, start: '00:00', end: timeText(lengths[i]) })
              }}
            >
              {files.map((f, i) => (
                <option value={i} key={i}>
                  {i + 1} · {f.name} · {timeText(lengths[i])}
                </option>
              ))}
            </select>
          </label>
          <small>在下方拖动进度条并标记起止位置，或输入分:秒。音轨时长 {timeText(lengths[track])}。</small>
        </>
      ) : (
        range && (
          <div className="pr-row">
            <strong>
              Part {target} · {timeText(range.end - range.start)}
            </strong>
            <button
              type="button"
              className="pr-small"
              onClick={() => {
                audio.current?.pause()
                onReady?.(0)
                test('idle')
                limit.current = undefined
                toggle(true)
              }}
            >
              <SlidersHorizontal />
              调整分节
            </button>
            <small className="pa-caption">
              音轨 {track + 1} · {source?.name} · {timeText(range.start)} – {timeText(range.end)}
            </small>
          </div>
        )
      )}
      <audio
        ref={audio}
        controls={open}
        hidden={!open}
        preload="metadata"
        aria-label="分节试听"
        onError={fail}
        onPlaying={() => {
          if (limit.current === undefined) return
          test('playing')
          if (!open && range) onReady?.(range.end - range.start)
        }}
        onTimeUpdate={(e) => {
          if (limit.current !== undefined && e.currentTarget.currentTime >= limit.current)
            e.currentTarget.pause()
        }}
        onPause={stopped}
        onEnded={stopped}
      />
      {open ? (
        <fieldset className="part-form" disabled={busy}>
          {(['start', 'end'] as const).map((k) => (
            <div key={k}>
              <label>
                {k === 'start' ? '起点' : '终点'}
                <input
                  aria-label={'Part ' + n + (k === 'start' ? ' 起点' : ' 终点')}
                  value={active[k]}
                  placeholder={k === 'start' ? '00:00' : '分:秒'}
                  onChange={(e) => edit({ ...active, [k]: e.target.value })}
                />
              </label>
              <button type="button" className="pr-small" onClick={() => mark(k)}>
                标记{k === 'start' ? '起点' : '终点'}
              </button>
            </div>
          ))}
          <div className="pr-actions">
            <button
              type="button"
              className="pr-small"
              onClick={() => edit({ track, start: '00:00', end: timeText(lengths[track]) })}
            >
              使用整条音轨
            </button>
            <button type="button" className="pr-small" disabled={!fields[n]} onClick={() => edit()}>
              清除本节
            </button>
            <button type="button" className="pr-small" disabled={!fields[n]} onClick={() => listen(parts[n])}>
              {preview === 'playing' ? '停止预听' : '预听起点'}
            </button>
          </div>
          <button
            type="button"
            className="pr-primary"
            disabled={!used.length && !dirty.current}
            onClick={save}
          >
            <Check />
            {busy ? '保存中…' : '确认并保存分节'}
            {used.length ? ' · ' + used.length + ' 节' : ''}
          </button>
        </fieldset>
      ) : (
        range && (
          <div className="pr-actions">
            <button type="button" onClick={() => listen(range)}>
              {preview === 'playing' ? (
                <>
                  <Pause />
                  停止试听
                </>
              ) : (
                <>
                  <Play />
                  {preview === 'ok' ? '再次试听' : '试听本节开头'}
                </>
              )}
            </button>
            <small role="status">
              {preview === 'playing' || preview === 'ok'
                ? '录音可播放，请确认对应节次。'
                : '先试听 3 秒，确认无误后开始。'}
            </small>
          </div>
        )
      )}
      {message && <small role="status">{message}</small>}
      {(error || preview === 'failed') && (
        <p className="pa-alert" role="alert">
          {error || '播放失败，请重新检查音轨。'}
        </p>
      )}
    </div>
  )
}
