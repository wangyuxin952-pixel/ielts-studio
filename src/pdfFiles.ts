import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'
import { docs } from './papers'

// All imported bytes stay here, outside the synchronised practice state and JSON backups.
export type PaperFile = {
  blob: Blob
  fingerprint: string
  count: number
  verified: boolean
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

async function identify(pdf: PDFDocumentProxy) {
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
        match: await identify(pdf.document),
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
  const verified = match === doc
  if (
    !verified &&
    docs[doc].pages &&
    !confirm(
      '未能识别为「' + docs[doc].title + '」原版。若为自备扫描版，请手动匹配题页和核对答案。继续导入吗？'
    )
  )
    throw new Error('已取消导入。')
  await replace(owner, doc, {
    blob: file.slice(0, file.size, 'application/pdf'),
    count,
    fingerprint,
    verified,
  })
}
