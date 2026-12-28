import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { createPortal } from 'react-dom'
import { BookOpen, Highlighter, MapPin, PenLine, Plus, ScanText, Trash2, X } from 'lucide-react'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import { docs, papers } from './papers'
import { pageNotes, savePageNotes, type PageMark, type PageNotes } from './pdfFiles'
import { lookup } from './words'
import { uid } from './model'
import notices from './scanNotices.txt?raw'
import {
  normalizeExtract,
  regionFrom,
  studyKey,
  termOf,
  type Region,
  type Point,
  type StudySource,
} from './scanRegion'

type Extract = {
  id: string
  page: number
  source: string
  kind: string
  text: string
  keyword: string
  comment: string
  box?: Region
}

type Props = {
  owner: string
  doc: string
  title: string
  fingerprint: string
  page: number
  pdf: PDFDocumentProxy
  surface: HTMLDivElement
  selection?: { text: string; mark: PageMark }
  study?: StudySource
  mark?: (box: Region) => void
  addWord: (word: string, example?: string, source?: string) => void
  notify: (message: string) => void
  jump: (page: number, box?: Region) => void
  canJump: (page: number) => boolean
  pin?: { box?: Region }
  ready: boolean
}

function position([x, y, w, h]: Region) {
  return { left: x * 100 + '%', top: y * 100 + '%', width: w * 100 + '%', height: h * 100 + '%' }
}

function DragRegion({ onPick }: { onPick: (box: Region) => void }) {
  const origin = useRef<{ id: number; xy: Point }>(null)
  const [region, preview] = useState<Region>()
  function point(e: PointerEvent<HTMLDivElement>): Point {
    const rect = e.currentTarget.getBoundingClientRect()
    return [(e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / rect.height]
  }
  function move(e: PointerEvent<HTMLDivElement>, done = false) {
    const start = origin.current
    if (!start || e.pointerId !== start.id) return
    const box = regionFrom(start.xy, point(e), e.currentTarget.offsetWidth, e.currentTarget.offsetHeight)
    preview(box)
    if (done) {
      origin.current = null
      if (box) onPick(box)
    }
  }
  return (
    <div
      className="scan-overlay"
      aria-hidden="true"
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0) return
        e.preventDefault()
        origin.current = { id: e.pointerId, xy: point(e) }
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e) => move(e)}
      onPointerUp={(e) => move(e, true)}
      onLostPointerCapture={() => {
        origin.current = null
        preview(undefined)
      }}
    >
      {region && <i className="scan-box" style={position(region)} />}
    </div>
  )
}

const types = ['答案依据', '同义替换', '长难句', '关键词', '听力原文', '其他摘录']

export default function ScanReader({
  owner,
  doc,
  title,
  fingerprint,
  page,
  pdf,
  surface,
  selection,
  study,
  mark,
  addWord,
  notify,
  jump,
  canJump,
  pin,
  ready,
}: Props) {
  const key = studyKey(page, study)
  const source =
    (papers.find((p) => p.id === study?.paperId)?.title || title) +
    (study ? ' · 第 ' + study.number + ' 题' : '') +
    ' · ' +
    docs[doc].title +
    ' 第 ' +
    page +
    ' 页'
  const [picking, pick] = useState(false)
  const [show, expand] = useState(false)
  const [notes, setNotes] = useState<Extract[]>()
  const [draft, edit] = useState<Extract>()
  const [reading, busy] = useState(false)
  const [saving, write] = useState(false)
  const [status, report] = useState('')
  const [gloss, setGloss] = useState('')
  const job = useRef<AbortController | undefined>(undefined)
  const localKey = JSON.stringify([owner, doc, fingerprint, key])
  const panel = useRef<HTMLDivElement>(null)
  const target = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!pin || !ready) return
    if (pin.box) target.current?.scrollIntoView({ block: 'center', inline: 'center' })
    else {
      surface.parentElement?.scrollTo(0, 0)
      panel.current?.scrollIntoView({ block: 'nearest' })
    }
  }, [pin, ready, surface])

  useEffect(() => {
    let live = true
    async function refresh() {
      try {
        const old = (await pageNotes(owner, doc, fingerprint, key)) as
          | (PageNotes & { extracts?: Extract[] })
          | undefined
        if (live) setNotes(old?.extracts || [])
      } catch {
        if (live) report('本机笔记暂不可用，仍可校对和查词。')
      }
    }
    const change = (e: Event) => {
      if ((e as CustomEvent).detail === localKey) void refresh()
    }
    void refresh()
    window.addEventListener('scan-notes', change)
    return () => {
      live = false
      window.removeEventListener('scan-notes', change)
      job.current?.abort()
    }
  }, [owner, doc, fingerprint, key, localKey])
  const term = termOf(draft?.keyword || '')
  useEffect(() => {
    let active = true
    setGloss('')
    if (!term) return
    const timer = window.setTimeout(() => {
      lookup(term)
        .then((hit) => {
          if (active) setGloss(hit.zh || '未找到释义，可在个人词库补充')
        })
        .catch(() => {
          if (active) setGloss('暂时无法读取词典')
        })
    }, 240)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [term])

  async function commit(next: Extract[]) {
    write(true)
    try {
      const data = { marks: [], extracts: next }
      await savePageNotes(owner, doc, fingerprint, key, data)
      setNotes(next)
      window.dispatchEvent(new CustomEvent('scan-notes', { detail: localKey }))
      edit(undefined)
      report('')
      expand(true)
      notify(next.length < (notes?.length || 0) ? '已移除本机摘录' : '精读笔记已保存到本机')
    } catch {
      notify('无法保存本机摘录，请检查存储空间。')
    } finally {
      write(false)
    }
  }
  function stop() {
    job.current?.abort()
    job.current = undefined
    busy(false)
    report('')
  }
  function start(text = '', box?: Region) {
    stop()
    pick(false)
    expand(false)
    const next: Extract = {
      id: uid(),
      page,
      source,
      kind: study?.review ? '答案依据' : '关键词',
      text: normalizeExtract(text),
      keyword: termOf(text),
      comment: '',
      box,
    }
    edit(next)
    requestAnimationFrame(() => panel.current?.scrollIntoView({ block: 'nearest' }))
    return next
  }
  async function recognize(item: Extract) {
    if (!item.box) return
    stop()
    const controller = new AbortController()
    job.current = controller
    busy(true)
    report('正在本机识别英文，首次使用会加载识别引擎…')
    const timeout = window.setTimeout(() => {
      if (controller === job.current) {
        stop()
        report('识别超时，可手动录入或重新框选。')
      }
    }, 60000)
    controller.signal.addEventListener('abort', () => clearTimeout(timeout), { once: true })
    try {
      const { readRegion } = await import('./scanOcr')
      controller.signal.throwIfAborted()
      const text = await readRegion(pdf, page, item.box, controller.signal)
      if (controller.signal.aborted) return
      edit({ ...item, text, keyword: termOf(text) })
      report(text ? '请对照原卷校对，再保存。' : '未识别到文字。请缩小范围或手动录入。')
    } catch {
      if (!controller.signal.aborted) report('无法识别，请手动录入或重新框选。')
    } finally {
      clearTimeout(timeout)
      if (controller === job.current) {
        job.current = undefined
        busy(false)
      }
    }
  }

  const heading = study ? '本题精读' : '本页摘录'
  const active = !!draft
  const visible = notes?.filter((note) => canJump(note.page))
  function save() {
    if (!draft || !notes || !draft.text.trim()) return
    const item = {
      ...draft,
      text: draft.text.trim(),
      keyword: draft.keyword.trim(),
      comment: draft.comment.trim(),
    }
    void commit([item, ...notes.filter((x) => x.id !== item.id)])
  }

  return (
    <div className="scan-tools" ref={panel}>
      <div className="pdoc-row">
        {!active && (
          <button
            type="button"
            disabled={!ready}
            aria-pressed={picking}
            onClick={() => {
              pick(!picking)
              expand(false)
            }}
          >
            <ScanText />
            {picking ? '取消框选' : '框选识别'}
          </button>
        )}
        {!active && !picking && (
          <>
            <button type="button" onClick={() => start(selection?.text, selection?.mark[0])}>
              <PenLine />
              {selection ? '摘录选文' : '手动摘录'}
            </button>
            {!!visible?.length && (
              <button type="button" aria-expanded={show} onClick={() => expand(!show)}>
                <BookOpen />
                {heading} {visible.length}
              </button>
            )}
          </>
        )}
        {picking && <span>拖框选中单词或一段英文，在本机识别。</span>}
        {!active && status && <span role="status">{status}</span>}
      </div>
      {createPortal(
        <>
          {pin?.box && ready && !draft && !picking && (
            <i
              key={JSON.stringify(pin.box)}
              ref={target}
              className="scan-box scan-pin"
              style={position(pin.box)}
            />
          )}
          {picking && <DragRegion onPick={(box) => void recognize(start('', box))} />}
          {draft?.box && draft.page === page && <i className="scan-box" style={position(draft.box)} />}
        </>,
        surface
      )}
      {draft && (
        <section className="scan-editor">
          <div className="pdoc-row">
            <b>
              {study ? '第 ' + study.number + ' 题精读' : '本页摘录'} · 第 {draft.page} 页
            </b>
            <button
              type="button"
              aria-label="关闭精读"
              disabled={saving}
              onClick={() => {
                stop()
                edit(undefined)
              }}
            >
              <X />
            </button>
          </div>
          <div className="pdoc-row">
            {draft.box && draft.page === page && mark && (
              <button type="button" onClick={() => mark(draft.box!)}>
                <Highlighter />
                标记选区
              </button>
            )}
            {reading && (
              <button type="button" onClick={stop}>
                停止并手动输入
              </button>
            )}
          </div>
          {status && <span role="status">{status}</span>}
          <textarea
            rows={3}
            maxLength={2000}
            aria-label="原文校对"
            placeholder="输入原文或校对识别结果"
            disabled={reading || saving}
            value={draft.text}
            onChange={(e) => edit({ ...draft, text: e.target.value })}
            onSelect={(e) => {
              const input = e.currentTarget
              const picked = termOf(input.value.slice(input.selectionStart, input.selectionEnd))
              if (picked) edit({ ...draft, keyword: picked })
            }}
          />
          <div className="pdoc-row">
            <input
              maxLength={120}
              aria-label="精读关键词"
              disabled={reading || saving}
              value={draft.keyword}
              onChange={(e) => edit({ ...draft, keyword: e.target.value })}
              placeholder="选中上方单词，或输入关键词"
            />
            <button
              type="button"
              disabled={!term || reading || saving}
              onClick={() => addWord(term, '', draft.source)}
            >
              <Plus />
              加入个人词库
            </button>
          </div>
          {gloss && <span aria-live="polite">{gloss}</span>}
          <select
            aria-label="摘录类别"
            disabled={reading || saving}
            value={draft.kind}
            onChange={(e) => edit({ ...draft, kind: e.target.value })}
          >
            {types.map((kind) => (
              <option key={kind}>{kind}</option>
            ))}
          </select>
          <textarea
            aria-label="精读分析"
            disabled={reading || saving}
            rows={2}
            maxLength={1200}
            value={draft.comment}
            onChange={(e) => edit({ ...draft, comment: e.target.value })}
            placeholder="记录判断理由、同义表达、句子主干或错因"
          />
          <small>原文与分析只存本机，随该 PDF 一起移除。加入词库仅带入关键词和来源。</small>
          <div className="pdoc-row">
            <button
              type="button"
              className="pr-primary"
              disabled={!notes || reading || saving || !draft.text.trim()}
              onClick={save}
            >
              保存精读笔记
            </button>
            {draft.box && draft.page === page && (
              <button
                type="button"
                disabled={reading || saving}
                onClick={() => {
                  stop()
                  edit(undefined)
                  pick(true)
                }}
              >
                重新框选
              </button>
            )}
          </div>
          <details>
            <summary>本机识别 · 开源许可</summary>
            <pre>{notices}</pre>
          </details>
        </section>
      )}
      {show &&
        !picking &&
        !active &&
        notes &&
        visible?.map((note) => (
          <section key={note.id} className="scan-note">
            <b>
              {note.kind} {note.keyword && ' · ' + note.keyword}
            </b>
            <small>{note.source}</small>
            <p>{note.text}</p>
            {note.comment && <p>{note.comment}</p>}
            <div className="pdoc-row">
              {canJump(note.page) && (
                <button
                  type="button"
                  onClick={() => {
                    expand(false)
                    jump(note.page, note.box)
                  }}
                >
                  <MapPin />
                  定位原文
                </button>
              )}
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  expand(false)
                  edit(note)
                }}
              >
                编辑
              </button>
              <button
                type="button"
                disabled={saving}
                aria-label="移除精读笔记"
                onClick={() => {
                  if (confirm('确定从本机移除这条精读笔记吗？'))
                    void commit(notes.filter((x) => x.id !== note.id))
                }}
              >
                <Trash2 />
              </button>
            </div>
          </section>
        ))}
    </div>
  )
}
