import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'
import { docs, papers } from './papers'
import type { AnswerKey } from './paperGrading'

// All imported bytes stay here, outside the synchronised practice state and JSON backups.
export type PaperFile = {
  blob: Blob
  fingerprint: string
  count: number
  verified: boolean
  audio?: Record<string, Blob>
  keys?: Record<string, AnswerKey>
}
export type PageMark = [number, number, number, number][]
export type PageNotes = { marks: PageMark[]; page?: number }
const scope = (owner: string) => location.pathname.replace(/index\.html$/, '') + ':' + owner

let db: Promise<IDBDatabase> | undefined
function database() {
  if (!db) {
    db = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('ielts-studio-papers', 1)
      request.onupgradeneeded = () => {
        request.result.createObjectStore('files')
        request.result.createObjectStore('annotations')
      }
      request.onsuccess = () => {
        request.result.onversionchange = () => {
          request.result.close()
          db = undefined
        }
        resolve(request.result)
      }
      request.onerror = () => reject(new Error('无法打开本机资料库，请允许浏览器保存网站数据。'))
    })
    db.catch(() => {
      db = undefined
    })
  }
  return db
}

async function transact<T>(
  write: boolean,
  run: (files: IDBObjectStore, notes: IDBObjectStore) => IDBRequest<T>
) {
  const local = await database()
  return new Promise<T>((resolve, reject) => {
    const tx = local.transaction(['files', 'annotations'], write ? 'readwrite' : 'readonly')
    const req = run(tx.objectStore('files'), tx.objectStore('annotations'))
    tx.oncomplete = () => resolve(req.result)
    tx.onabort = () =>
      reject(
        new Error(
          tx.error?.name === 'QuotaExceededError'
            ? '本机存储空间不足，请清理不再使用的资料后重试。'
            : '无法读写本机资料，请检查浏览器的存储权限。'
        )
      )
  })
}

export function paperFile(owner: string, doc: string) {
  return transact<PaperFile | undefined>(false, (files) => files.get([scope(owner), doc]))
}

export async function hasPdf(owner: string, doc: string) {
  return (await transact(false, (files) => files.count([scope(owner), doc]))) > 0
}

export function pageNotes(owner: string, doc: string, fingerprint: string, page: string) {
  return transact<PageNotes | undefined>(false, (_, notes) =>
    notes.get([scope(owner), doc, fingerprint, page])
  )
}

export async function savePageNotes(
  owner: string,
  doc: string,
  fingerprint: string,
  page: string,
  data: PageNotes
) {
  await transact(true, (_, notes) => notes.put(data, [scope(owner), doc, fingerprint, page]))
}

async function replace(owner: string, doc: string, file?: PaperFile) {
  const key = [scope(owner), doc]
  await transact(true, (files, notes) => {
    const previous = files.get(key)
    previous.onsuccess = () => {
      if (!file || file.fingerprint !== previous.result?.fingerprint) {
        notes.delete(IDBKeyRange.bound(key, [...key, []]))
      }
      if (file) files.put(file, key)
      else files.delete(key)
    }
    return previous
  })
  window.dispatchEvent(new CustomEvent('paperfiles', { detail: { owner, doc } }))
}

export async function removePdf(owner: string, doc: string) {
  await replace(owner, doc)
}

declare global {
  interface Window {
    __PAPER_WORKER__?: string
  }
}
let localWorker: string | undefined
export async function pdfLibrary() {
  const pdf = await import('pdfjs-dist/legacy/build/pdf.mjs')
  if (!localWorker) {
    const worker = window.__PAPER_WORKER__
    localWorker = worker
      ? URL.createObjectURL(
          new Blob([Uint8Array.from(atob(worker), (c) => c.charCodeAt(0))], { type: 'text/javascript' })
        )
      : workerUrl
  }
  pdf.GlobalWorkerOptions.workerSrc = localWorker
  return pdf
}

export async function openPdf(blob: Blob) {
  const pdf = await pdfLibrary()
  const task = pdf.getDocument({
    data: await blob.arrayBuffer(),
    enableXfa: false,
    useWasm: false,
    useSystemFonts: true,
    verbosity: 0,
  })
  try {
    const document = await task.promise
    return { document, close: () => task.destroy() }
  } catch (error) {
    await task.destroy().catch(() => {})
    const encrypted = error instanceof Error && error.name === 'PasswordException'
    throw new Error(
      encrypted ? '无法读取加密 PDF，请选择无需密码的文件。' : 'PDF 无法打开，请检查文件是否下载完整。'
    )
  }
}

export async function extractLines(page: PDFPageProxy) {
  const { items } = await page.getTextContent()
  let text = '',
    x = 0,
    y = 0
  for (const item of items) {
    if (!('str' in item)) continue
    const [left, top] = item.transform.slice(4)
    if (text && !text.endsWith('\n')) {
      if (Math.abs(top - y) > Math.max(3, item.height / 2)) text += '\n'
      else if (left - x > Math.max(1, item.height / 6)) text += ' '
    }
    text += item.str
    if (item.hasEOL) text += '\n'
    x = left + item.width
    y = top
  }
  return text
    .normalize('NFKC')
    .replace(/[^\S\n]+/g, ' ')
    .replace(/ *\n+ */g, '\n')
    .trim()
}

export async function readPages(owner: string, doc: string, pages?: number[]) {
  const file = await paperFile(owner, doc)
  if (!file) throw new Error('请先导入' + (docs[doc]?.title || '对应资料'))
  if (!file.verified && docs[doc]?.pages) throw new Error('此版本需手动核对答案。')
  const pdf = await openPdf(file.blob)
  try {
    const numbers = pages || Array.from({ length: pdf.document.numPages }, (_, i) => i + 1)
    const lines: string[] = []
    for (const n of numbers) {
      const page = await pdf.document.getPage(n)
      lines.push(await extractLines(page))
      page.cleanup()
    }
    return lines
  } finally {
    await pdf.close()
  }
}

// Match known editions by trailer ID and page count; alternate exports must also match the document heading.
const editions: Record<string, [string, RegExp]> = {
  lfull: ['b7e3bd6edb047741aa42afc1153cb417', /listeningsampletestmodifiedlargeprintversion/],
  lkey: ['f8bba5f6979d53479459c6edf767fb14', /listeningsampletestmodifiedlargeprintversionanswerkey/],
  lsample: ['8f9d5c6bf86a81459ec1731c21427a39', /ieltslisteningsampletasks/],
  rtext: ['8e78f5c3c071154aa7aba006ff341878', /textbooklet.*academicreadingsampletest/],
  rquestions: ['f69349f8cb34ae4ebd1c13c3ee8f9b58', /questionbooklet.*academicreadingsampletest/],
  rkey: ['5554efea7f57db41bf9b95dc6cc84ba0', /academicreadingsampletest.*answerkey/],
  rskills: ['bcfd10cfd832e443bdc9f2960fdf0312', /ieltsacademicreadingsampletasks/],
  spart: ['89424d5bcf6fcb41b2ec3473c76e9022', /ieltsspeakingsampletasks/],
  sret: ['c2cc052b4156e94ab2a602041ac22406', /exploringdifficultyinspeakingtasks/],
  wsample: ['e65eb45a9fb2cd4b893edaefabd0f5ab', /ieltsacademicwritingsampletasks/],
  wret: ['bd27ea9e3a7646978c65ed4246c487a2', /researchingparticipantstakingieltsacademicwriting/],
  w16: ['14d1681bc4a64ac4a3e11bc7e61f7a83', /20243.*comparabilityofieltsacademic/],
}

// Two different answer volumes have 44 pages. Never infer an edition from size alone.
const scans: Record<string, string> = {
  c8: '21021df32756d1219be86060afe77df2',
  c8key: '6def1f2c791fa5e613d4230816fc5113',
  c10: '843fcc7da43223d015c6c4d5583eecb5',
  c10key: 'e93ba5deb85075420a3bb549e1f95a3a',
  c9: 'ef3475d16e7a0aa20cdb5c1c07cc7e74',
  c9key: '892ee5cab629ea3cb93f23e70a40cbf6',
}

function namedScan(filename: string, count: number) {
  const edition = /(?:剑桥|雅思|cambridge|ielts)\D*0?(10|[89])(?!\d)/i.exec(filename)?.[1]
  if (!edition) return
  const book = 'c' + edition
  const id = count === docs[book + 'key'].pages ? book + 'key' : book
  return count === docs[id].pages ? id : undefined
}

async function identify(pdf: PDFDocumentProxy) {
  const scan = Object.keys(scans).find(
    (id) => docs[id].pages === pdf.numPages && scans[id] === pdf.fingerprints[0]
  )
  if (scan) return scan
  const entries = Object.entries(editions).filter(([id]) => docs[id]?.pages === pdf.numPages)
  if (!entries.length) return
  const direct = entries.find(([, [id]]) => pdf.fingerprints[0] === id)
  if (direct) return direct[0]
  const heading = (await extractLines(await pdf.getPage(1))).toLowerCase().replace(/[^a-z0-9]/g, '')
  return entries.find(([, [, pattern]]) => pattern.test(heading))?.[0]
}

type FileInfo = Pick<PaperFile, 'count' | 'fingerprint'> & { match?: string }
const inspected = new WeakMap<File, Promise<FileInfo>>()
async function inspect(file: File): Promise<FileInfo> {
  const cached = inspected.get(file)
  if (cached) return cached
  if (!file.size || !new TextDecoder().decode(await file.slice(0, 1024).arrayBuffer()).includes('%PDF-')) {
    throw new Error('请选取完整的 PDF 文件，不能直接导入网页或图片。')
  }
  const task = (async () => {
    const pdf = await openPdf(file)
    try {
      return {
        match: (await identify(pdf.document)) || namedScan(file.name, pdf.document.numPages),
        fingerprint: pdf.document.fingerprints[0] || crypto.randomUUID(),
        count: pdf.document.numPages,
      }
    } finally {
      await pdf.close()
    }
  })()
  inspected.set(file, task)
  return task
}

export async function detectPdf(file: File) {
  return (await inspect(file)).match
}

export async function importPdf(owner: string, doc: string, file: File) {
  if (!Object.hasOwn(docs, doc)) throw new Error('未知的资料类型。')
  const { count, fingerprint, match } = await inspect(file)
  if (match && match !== doc)
    throw new Error('这份 PDF 对应「' + docs[match].title + '」，请选用匹配的资料。')
  const verified = scans[doc] ? scans[doc] === fingerprint && count === docs[doc].pages : match === doc
  if (
    !verified &&
    docs[doc].pages &&
    !confirm(
      '未能识别为「' + docs[doc].title + '」原版。若为自备扫描版，请手动匹配题页和核对答案。继续导入吗？'
    )
  )
    throw new Error('已取消导入。')
  const old = await paperFile(owner, doc)
  if (old?.fingerprint === fingerprint) return
  await replace(owner, doc, {
    blob: file.slice(0, file.size, 'application/pdf'),
    count,
    fingerprint,
    verified,
  })
}

export async function attachedAudio(owner: string, doc: string, id: string) {
  const audio = (await paperFile(owner, doc))?.audio?.[id]
  // Detach the small audio clip from its backing archive for browser media seeking.
  return audio && new Blob([await audio.arrayBuffer()], { type: 'audio/mpeg' })
}

export async function fetchOfficial(owner: string, doc: string) {
  const url = docs[doc]?.url
  if (!url?.startsWith('https://ielts.org/cdn/')) throw Error('请手动选择对应的 PDF。')
  const response = await fetch(url, {
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(25000),
  })
  if (!response.ok) throw Error('官网暂时无法连接。')
  const file = new File([await response.blob()], doc + '.pdf', { type: 'application/pdf' })
  if ((await detectPdf(file)) !== doc) throw Error('官网文件已更换，请手动核对版本。')
  if (!(await hasPdf(owner, doc))) await importPdf(owner, doc, file)
}

// A local package is data only. Its manifest has a bounded length, no executable
// markup, URLs or file paths. Validate everything before a single atomic commit.
type Keys = Record<string, AnswerKey>
function validateKeys(keys: Keys, book: string) {
  const expected = [...new Set(papers.filter((p) => p.doc === book && p.first).map((p) => p.keyId || p.id))]
  if (!keys || Object.keys(keys).length !== expected.length) return false
  return expected.every((id) => {
    const rows = keys[id]
    if (!rows || Object.keys(rows).length !== 40) return false
    for (let n = 1; n <= 40; n++) {
      const item = rows[n]
      if (
        !Array.isArray(item?.ids) ||
        !item.ids.includes(n) ||
        item.ids.length > 5 ||
        new Set(item.ids).size !== item.ids.length ||
        !item.ids.every(
          (k) => Number.isInteger(k) && k >= 1 && k <= 40 && rows[k]?.ids?.join() === item.ids.join()
        ) ||
        !Array.isArray(item.accepted) ||
        !item.accepted.length ||
        item.accepted.length > 64 ||
        !item.accepted.every((s) => typeof s === 'string' && s.trim() && s.length < 180)
      )
        return false
    }
    return true
  })
}

const packBooks = new Map([
  ['IELTS01-', 'c8'],
  ['IELTS02-', 'c9'],
  ['IELTS03-', 'c10'],
])

export async function importPack(owner: string, pack: Blob, report: (msg: string) => void) {
  const invalid = new Error('资料包不完整或版本不符，请重新选择 .ielts 文件。')
  const header = await pack.slice(0, 16).text()
  const book = packBooks.get(header.slice(0, 8))
  if (!book || !/^[0-9]{8}$/.test(header.slice(8))) throw invalid
  const size = Number(header.slice(8))
  if (!size || size > 300000) throw invalid
  let pos = 16 + size
  const manifest = JSON.parse(await pack.slice(16, pos).text())
  if (!validateKeys(manifest.keys, book) || !Array.isArray(manifest.entries)) throw invalid
  const inputs = new Map<string, Blob>()
  for (const entry of manifest.entries) {
    const { id, bytes } = entry
    if (!Number.isSafeInteger(bytes) || bytes < 100 || pos + bytes > pack.size || inputs.has(id))
      throw invalid
    inputs.set(id, pack.slice(pos, pos + bytes))
    pos += bytes
  }
  const ids = book === 'c8' ? ['c8', 'c8key', 'lfull', 'lkey', 'lsample'] : [book, book + 'key']
  const audio = papers.filter((p) => p.audioUrl && ids.includes(p.doc))
  if (pos !== pack.size || inputs.size !== ids.length + audio.length) throw invalid
  const updates = new Map<string, PaperFile>()
  const changed: string[] = []
  for (const doc of ids) {
    const blob = inputs.get(doc)
    if (!blob) throw invalid
    report('正在核对' + docs[doc].title)
    const file = new File([blob], doc + '.pdf', { type: 'application/pdf' })
    const { fingerprint, count, match } = await inspect(file)
    if (count !== docs[doc].pages || match !== doc || (scans[doc] && scans[doc] !== fingerprint))
      throw invalid
    const old = await paperFile(owner, doc)
    if (old && old.fingerprint !== fingerprint) changed.push(docs[doc].title)
    const audioFiles: Record<string, Blob> = {}
    for (const p of audio.filter((p) => p.doc === doc)) {
      const data = inputs.get(p.id)
      if (!data || data.size > 30000000) throw invalid
      const head = new Uint8Array(await data.slice(0, 3).arrayBuffer())
      if (!(head[0] === 255 && head[1] >= 224) && String.fromCharCode(...head) !== 'ID3') throw invalid
      audioFiles[p.id] = data.slice(0, data.size, 'audio/mpeg')
    }
    updates.set(doc, {
      blob: file.slice(0, file.size, 'application/pdf'),
      fingerprint,
      count,
      verified: true,
      keys: doc === book + 'key' ? manifest.keys : undefined,
      audio: audioFiles,
    })
  }
  if (changed.length && !confirm('以下资料将替换并清除旧版页面标记，是否继续？\n' + changed.join('\n')))
    throw Error('已取消导入。')
  report('正在保存到本机…')
  await transact(true, (files, notes) => {
    for (const [doc, file] of updates) {
      const key = [scope(owner), doc]
      if (changed.includes(docs[doc].title)) notes.delete(IDBKeyRange.bound(key, [...key, []]))
      files.put(file, key)
    }
    return files.count()
  })
  window.dispatchEvent(new Event('paperfiles'))
  return book
}
