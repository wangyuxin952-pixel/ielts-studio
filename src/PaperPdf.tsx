import { useEffect, useRef, useState } from 'react'
import type { PDFDocumentProxy, RenderTask, TextLayer } from 'pdfjs-dist'
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileUp,
  Highlighter,
  Minus,
  Plus,
  Trash2,
  Undo2,
  X,
} from 'lucide-react'
import { docs } from './papers'
import { lookup } from './words'
import {
  importPdf,
  openPdf,
  pageNotes,
  paperFile,
  pdfLibrary,
  removePdf,
  savePageNotes,
  type PageMark,
  type PaperFile,
} from './pdfFiles'
import ScanReader from './ScanReader'
import type { Region, StudySource } from './scanRegion'
import './paperPdf.css'

export { detectPdf, hasPdf, importPdf, readPages, removePdf } from './pdfFiles'

type Props = {
  owner: string
  doc: string
  pages?: number[]
  title: string
  positionKey?: string
  study?: StudySource
  promptOnly?: boolean
  promptNumber?: number
  notify: (message: string) => void
  addWord: (word: string, example?: string, source?: string) => void
}
type Reader = Props & { pdf: PDFDocumentProxy; file: PaperFile }
type SelectionInfo = { text: string; mark: PageMark }

function message(error: unknown) {
  return error instanceof Error ? error.message : '无法读取本机资料。'
}

// A new exercise may use a different subset of the same file, e.g. the model answer.
export function PaperPdf(props: Props) {
  const identity = [
    props.owner,
    props.doc,
    props.positionKey || props.title,
    props.promptOnly,
    props.promptNumber,
  ]
  return <Source key={JSON.stringify(identity)} {...props} />
}
export default PaperPdf

function Source(props: Props) {
  const { doc, owner, notify } = props
  const source = docs[doc]
  const input = useRef<HTMLInputElement>(null)
  const [version, refresh] = useState(0)
  const [working, busy] = useState(false)
  const [file, setFile] = useState<PaperFile | null>()
  const [pdf, setPdf] = useState<PDFDocumentProxy>()
  const [error, setError] = useState('')

  useEffect(() => {
    function changed(e: Event) {
      const data = (e as CustomEvent).detail
      if (data && (data.owner !== owner || data.doc !== doc)) return
      setFile(undefined)
      setPdf(undefined)
      setError('')
      refresh((v) => v + 1)
    }
    window.addEventListener('paperfiles', changed)
    return () => window.removeEventListener('paperfiles', changed)
  }, [owner, doc])

  useEffect(() => {
    let active = true
    let opened: Awaited<ReturnType<typeof openPdf>> | undefined
    async function load() {
      const saved = await paperFile(owner, doc)
      if (!active) return
      setFile(saved || null)
      if (!saved) return
      opened = await openPdf(saved.blob)
      if (active) setPdf(opened.document)
      else await opened.close()
    }
    load().catch((e) => {
      if (active) setError(message(e))
    })
    return () => {
      active = false
      opened?.close().catch(() => {})
    }
  }, [owner, doc, version])

  async function update(next?: File) {
    if (!next && !confirm('移除本机的「' + source.title + '」和其中的标记、精读笔记？练习记录会保留。'))
      return
    if (next && file && !confirm('替换「' + source.title + '」？更换版本将移除旧文件上的标记和精读笔记。'))
      return
    busy(true)
    setError('')
    try {
      if (next) await importPdf(owner, doc, next)
      else await removePdf(owner, doc)
      notify(next ? '已保存到本机资料库' : '已从本机移除')
    } catch (e) {
      setError(message(e))
    } finally {
      busy(false)
    }
  }

  const link = source.url && (
    <a href={source.url} target="_blank" rel="noopener noreferrer">
      {source.pages ? '打开官方 PDF' : '查看出版信息'} <ExternalLink />
    </a>
  )
  return (
    <div className="pdoc" aria-label={source.title}>
      <input
        type="file"
        accept=".pdf,application/pdf"
        ref={input}
        aria-label={'导入' + source.title}
        hidden
        onChange={(e) => {
          const selected = e.target.files?.[0]
          e.target.value = ''
          if (selected) void update(selected)
        }}
      />
      {file && pdf && <Viewer key={JSON.stringify(props.pages)} {...props} file={file} pdf={pdf} />}
      {!pdf && file !== null && !error && (
        <div className="pdoc-info" role="status">
          正在打开本机资料…
        </div>
      )}
      {error && (
        <div className="pdoc-info pdoc-error" role="alert">
          {error}
        </div>
      )}
      {!file && (file === null || error) && (
        <div className="pdoc-empty">
          <strong>{source.title}</strong>
          <p>
            {!source.url
              ? '导入对应册的个人资料包或扫描版 PDF 即可看题。'
              : source.pages
                ? '下载官方 PDF 后导入，系统会定位到练习页。'
                : '导入你已合法取得的 PDF，按书中题目设置对应页码。'}
            文件仅保存在当前浏览器。
          </p>
          <div className="pdoc-row">
            {link}
            <button
              type="button"
              className="pr-primary"
              disabled={working}
              onClick={() => input.current?.click()}
            >
              <FileUp /> {working ? '正在导入…' : '导入 PDF'}
            </button>
          </div>
        </div>
      )}
      {file && (
        <div className="pdoc-row pdoc-files">
          {link}
          <button type="button" disabled={working} onClick={() => input.current?.click()}>
            <FileUp /> {working ? '正在导入…' : '更换 PDF'}
          </button>
          <button type="button" disabled={working} onClick={() => update()}>
            <Trash2 /> 移除
          </button>
        </div>
      )}
    </div>
  )
}

function PageInput({ max, initial, go }: { max: number; initial: number; go: (n: number) => void }) {
  return (
    <form
      className="pdoc-row pdoc-jump"
      onSubmit={(e) => {
        e.preventDefault()
        go(Number(new FormData(e.currentTarget).get('page')))
      }}
    >
      <input
        type="number"
        name="page"
        key={initial}
        aria-label="PDF 实际页码"
        defaultValue={initial}
        required
        min={1}
        max={max}
        step={1}
        inputMode="numeric"
      />
      / {max}
      <button type="submit">前往</button>
    </form>
  )
}

function Viewer(props: Reader) {
  const { owner, doc, file, pages, title, notify } = props
  const [index, setIndex] = useState(0)
  const [pin, setPin] = useState<{ page: number; box?: Region; question?: number }>()
  useEffect(() => {
    if (!pin) return
    const clear = window.setTimeout(() => setPin(undefined), 5000)
    return () => clearTimeout(clear)
  }, [pin])
  const [zoom, setZoom] = useState(1)
  const expected = pages?.[index]
  // Known editions are strictly confined to the supplied page list. Other editions
  // require an explicit local page mapping. A book remembers the last page per task.
  const fixed = file.verified && pages !== undefined
  const bookmark = JSON.stringify(['position', props.positionKey || title, expected])
  const [position, setPosition] = useState<{ bookmark: string; page?: number }>()
  const current = fixed ? expected : position?.bookmark === bookmark ? position.page : undefined
  useEffect(() => {
    if (fixed) return
    let active = true
    pageNotes(owner, doc, file.fingerprint, bookmark)
      .then((stored) => {
        if (active) setPosition({ bookmark, page: stored?.page || (expected ? undefined : 1) })
      })
      .catch(() => {
        if (active) setPosition({ bookmark, page: expected ? undefined : 1 })
      })
    return () => {
      active = false
    }
  }, [bookmark, owner, doc, file, fixed, expected])

  function go(n: number) {
    if (fixed || !Number.isInteger(n) || n < 1 || n > file.count) return
    setPosition({ bookmark, page: n })
    savePageNotes(owner, doc, file.fingerprint, bookmark, { page: n, marks: [] }).catch(() =>
      notify('未能记住此页码。')
    )
  }
  function canJump(page: number) {
    return fixed ? pages.includes(page) : !pages || current === page
  }
  function jump(page: number, box?: Region) {
    if (!canJump(page)) return
    if (fixed) setIndex(pages.indexOf(page))
    else if (!pages) go(page)
    setPin({ page, box, question: props.study?.number })
  }

  if (pages?.length === 0) return <div className="pdoc-info">本环节没有可预览的题页。</div>
  return (
    <>
      <div className="pdoc-row pdoc-tools">
        <div className="pdoc-row">
          <button
            type="button"
            aria-label="上一页"
            disabled={pages ? !index : !current || current <= 1}
            onClick={() => (pages ? setIndex(index - 1) : go((current || 1) - 1))}
          >
            <ChevronLeft />
          </button>
          {pages ? (
            <span>
              第 {expected} 页
              {pages.length > 1 && (
                <small>
                  {' '}
                  · {index + 1}/{pages.length}
                </small>
              )}
            </span>
          ) : (
            current && <PageInput max={file.count} initial={current} go={go} />
          )}
          <button
            type="button"
            aria-label="下一页"
            disabled={pages ? index >= pages.length - 1 : !current || current >= file.count}
            onClick={() => (pages ? setIndex(index + 1) : go((current || 1) + 1))}
          >
            <ChevronRight />
          </button>
        </div>
        <div className="pdoc-row">
          <button type="button" aria-label="缩小" disabled={zoom <= 1} onClick={() => setZoom(zoom - 0.25)}>
            <Minus />
          </button>
          <button type="button" aria-label="适应宽度" title="适应宽度" onClick={() => setZoom(1)}>
            {zoom * 100}%
          </button>
          <button type="button" aria-label="放大" disabled={zoom >= 3} onClick={() => setZoom(zoom + 0.25)}>
            <Plus />
          </button>
        </div>
      </div>
      {!fixed && expected && (
        <div className="pdoc-row pdoc-info">
          <span>自备版本，请匹配实际页码</span>
          <PageInput
            key={bookmark}
            max={file.count}
            initial={current || Math.min(expected, file.count)}
            go={go}
          />
        </div>
      )}
      {current && (
        <Sheet
          key={current}
          {...props}
          page={current}
          zoom={zoom}
          jump={jump}
          canJump={canJump}
          pin={pin?.page === current && pin.question === props.study?.number ? pin : undefined}
        />
      )}
    </>
  )
}

// The text layer holds no persisted text. Save highlights as fractions of the
// page so the same marks survive zoom, device pixel ratio and orientation changes.
function selectedText(layer: HTMLElement): SelectionInfo | undefined {
  const sel = window.getSelection()
  if (
    !sel?.rangeCount ||
    sel.isCollapsed ||
    !layer.contains(sel.anchorNode) ||
    !layer.contains(sel.focusNode)
  )
    return
  const text = sel.toString().normalize('NFKC').replace(/\s+/g, ' ').trim()
  if (!text) return
  const box = layer.getBoundingClientRect()
  if (!box.width || !box.height) return
  const mark: PageMark = []
  for (const r of sel.getRangeAt(0).getClientRects()) {
    if (r.width > 0 && r.height > 0) {
      mark.push([
        (r.left - box.left) / box.width,
        (r.top - box.top) / box.height,
        r.width / box.width,
        r.height / box.height,
      ])
    }
  }
  if (mark.length) return { text, mark }
}

// Coordinates in PDF points, measured from the top left of the identified edition.
// Do not expose neighbouring prompts or the sample transcript via text selection.
function speakingBox(doc: string, page: number, card?: number) {
  if (doc === 'spart' && (page === 3 || page === 5 || page === 6)) {
    return { x: 45, y: 42, w: 505, h: page === 3 ? 310 : page === 5 ? 378 : 205 }
  }
  if (doc === 'sret' && page === 34 && card && card >= 1 && card <= 9) {
    const lines = [332, 406, 497, 556, 633, 710]
    const row = (card - 1) % 5
    return { x: card <= 5 ? 52 : 265, y: lines[row], w: 212, h: lines[row + 1] - lines[row] }
  }
}

function Sheet({
  owner,
  doc,
  file,
  pdf,
  page,
  zoom,
  notify,
  addWord,
  title,
  promptOnly,
  promptNumber,
  study,
  jump,
  canJump,
  pin,
}: Reader & {
  page: number
  zoom: number
  jump: (page: number, box?: Region) => void
  canJump: (page: number) => boolean
  pin?: { box?: Region }
}) {
  const clipped = !!promptOnly && file.verified && !!speakingBox(doc, page, promptNumber)
  const markId = clipped ? page + ':prompt:' + (promptNumber || '') : String(page)
  const [surface, setSurface] = useState<HTMLDivElement | null>(null)
  const locked = study?.timed && !study.review
  const view = useRef<HTMLDivElement>(null)
  const layer = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const [marks, setMarks] = useState<PageMark[]>()
  const [selected, select] = useState<SelectionInfo>()
  const [meaning, setMeaning] = useState('')
  const [status, setStatus] = useState<'loading' | 'ready' | 'scan' | 'failed'>('loading')
  const word = selected?.text.replace(/^[^a-z]+|[^a-z]+$/gi, '') || ''
  const short = !locked && !!word && word.length <= 120
  const tools = !locked && !promptOnly && !clipped && (study || status === 'scan')
  useEffect(() => {
    select(undefined)
  }, [study?.number, locked])

  useEffect(() => {
    const element = view.current!
    const observer = new ResizeObserver(() => setWidth(element.clientWidth))
    observer.observe(element)
    setWidth(element.clientWidth)
    function picked() {
      const result = layer.current && selectedText(layer.current)
      if (result) select(result)
    }
    document.addEventListener('selectionchange', picked)
    return () => {
      observer.disconnect()
      document.removeEventListener('selectionchange', picked)
    }
  }, [])
  useEffect(() => {
    let active = true
    setMeaning('')
    if (short) {
      const timer = setTimeout(() => {
        lookup(word)
          .then((item) => {
            if (active)
              setMeaning(
                item.zh ? [item.zh, item.note].filter(Boolean).join(' · ') : '词典暂无释义，可手动补充'
              )
          })
          .catch(() => {
            if (active) setMeaning('暂时无法读取词典')
          })
      }, 180)
      return () => {
        active = false
        clearTimeout(timer)
      }
    }
  }, [word, short])
  useEffect(() => {
    let active = true
    pageNotes(owner, doc, file.fingerprint, markId)
      .then((data) => {
        if (active) setMarks(data?.marks || [])
      })
      .catch(() => {
        if (active) setMarks([])
      })
    return () => {
      active = false
    }
  }, [owner, doc, file, markId])

  useEffect(() => {
    if (!width) return
    let active = true
    let drawing: RenderTask | undefined
    let text: TextLayer | undefined
    const holder = layer.current!
    const canvas = document.createElement('canvas')
    const words = document.createElement('div')
    words.className = 'pdoc-text'
    setStatus('loading')
    select(undefined)
    async function paint() {
      const [lib, sheet] = await Promise.all([pdfLibrary(), pdf.getPage(page)])
      if (!active) return
      const natural = sheet.getViewport({ scale: 1 })
      const clip = clipped && speakingBox(doc, page, promptNumber)
      const { x, y, w, h } = clip || { x: 0, y: 0, w: natural.width, h: natural.height }
      const scale = (width * zoom) / w
      const viewport = sheet.getViewport({ scale })
      const ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(8000000 / (w * h)) / scale)
      canvas.width = Math.floor(w * scale * ratio)
      canvas.height = Math.floor(h * scale * ratio)
      canvas.style.height = h * scale + 'px'
      canvas.setAttribute('aria-hidden', 'true')
      words.style.setProperty('--total-scale-factor', String(viewport.scale * sheet.userUnit))
      words.style.left = -x * scale + 'px'
      words.style.top = -y * scale + 'px'
      holder.replaceChildren(canvas, words)
      drawing = sheet.render({
        canvas,
        viewport,
        transform: [ratio, 0, 0, ratio, -x * scale * ratio, -y * scale * ratio],
      })
      await drawing.promise
      if (!active) return
      try {
        const content = await sheet.getTextContent()
        if (!active) return
        if (clip)
          content.items = content.items.filter((item) => {
            if (!('str' in item)) return false
            const [left, top] = natural.convertToViewportPoint(item.transform[4], item.transform[5])
            return left >= x && left < x + w && top >= y && top < y + h
          })
        text = new lib.TextLayer({ textContentSource: content, container: words, viewport })
        await text.render()
        if (active) setStatus(text.textContentItemsStr.some((s) => s.trim()) ? 'ready' : 'scan')
      } catch {
        if (active) setStatus('scan')
      }
    }
    paint().catch(() => {
      if (active) setStatus('failed')
    })
    return () => {
      active = false
      drawing?.cancel()
      text?.cancel()
      holder.replaceChildren()
      canvas.width = 0
    }
  }, [width, zoom, page, pdf, doc, clipped, promptNumber])

  function dismiss() {
    select(undefined)
    window.getSelection()?.removeAllRanges()
  }
  function save(next: PageMark[]) {
    dismiss()
    setMarks(undefined)
    savePageNotes(owner, doc, file.fingerprint, markId, { marks: next })
      .catch(() => notify('标记仅本次可见，本机保存失败。'))
      .finally(() => setMarks(next))
  }

  return (
    <>
      {surface && tools && (
        <ScanReader
          key={JSON.stringify([study?.paperId, study?.number])}
          owner={owner}
          doc={doc}
          title={title}
          fingerprint={file.fingerprint}
          page={page}
          pdf={pdf}
          surface={surface}
          selection={selected}
          study={study}
          mark={marks ? (box) => save([...marks, [box]]) : undefined}
          addWord={addWord}
          notify={notify}
          jump={jump}
          canJump={canJump}
          pin={pin}
          ready={status === 'scan' || status === 'ready'}
        />
      )}
      <div
        className="pdoc-view"
        ref={view}
        tabIndex={0}
        role="region"
        aria-label={title + ' PDF 第 ' + page + ' 页'}
      >
        <div className="pdoc-sheet" ref={setSurface} style={{ width: zoom * 100 + '%' }}>
          <div ref={layer} />
          {!locked &&
            marks?.flat().map(([x, y, w, h], i) => (
              <i
                className="pdoc-mark"
                key={i}
                style={{
                  left: x * 100 + '%',
                  top: y * 100 + '%',
                  width: w * 100 + '%',
                  height: h * 100 + '%',
                }}
              />
            ))}
        </div>
      </div>
      <div className="pdoc-row pdoc-actions">
        {status === 'failed' && <span className="pdoc-error">本页无法显示，请查看原文件或更换 PDF。</span>}
        {status === 'loading' && <span role="status">正在载入题页…</span>}
        {status === 'scan' && (
          <span>{tools ? '扫描页 · 可在上方框选英文或手动摘录。' : '扫描页 · 此页没有可选文字。'}</span>
        )}
        {locked && !promptOnly && <span>计时交卷后可查词和精读。</span>}
        {!locked && status === 'ready' && !selected && <span>选中文字可查词、标记或加入词库</span>}
        {!locked && selected && (
          <>
            <div className="pdoc-meaning" aria-live="polite">
              <strong>
                {selected.text.slice(0, 120)}
                {selected.text.length > 120 && '…'}
              </strong>{' '}
              {meaning}
            </div>
            <button type="button" disabled={!marks} onClick={() => save([...(marks || []), selected.mark])}>
              <Highlighter /> 标记
            </button>
            {short && (
              <button
                type="button"
                onClick={() =>
                  addWord(
                    word,
                    '',
                    title + (study ? ' · 第 ' + study.number + ' 题' : '') + ' · 第 ' + page + ' 页'
                  )
                }
              >
                <Plus /> 加入个人词库
              </button>
            )}
            <button type="button" aria-label="关闭选词" onClick={dismiss}>
              <X />
            </button>
          </>
        )}
        {!locked && !!marks?.length && (
          <button type="button" onClick={() => save(marks.slice(0, -1))}>
            <Undo2 /> 撤销标记
          </button>
        )}
      </div>
    </>
  )
}
