import { createWorker, OEM, PSM } from 'tesseract.js'
import workerSource from 'tesseract.js/dist/worker.min.js?raw'
import coreUrl from 'tesseract.js-core/tesseract-core-lstm.wasm.js?url'
import modelUrl from '@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz?url'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import { normalizeExtract, regionRender, type Region } from './scanRegion'

// These are immutable application assets. No request contains text, file data or coordinates.
async function asset(url: string) {
  const path = new URL(url, location.href)
  if (path.protocol !== 'data:' && path.origin !== location.origin) throw Error('Unexpected OCR source')
  const response = await fetch(path, {
    credentials: 'omit',
    redirect: 'error',
    signal: AbortSignal.timeout(45000),
  })
  if (!response.ok) throw Error('OCR asset unavailable')
  return response.arrayBuffer()
}

let engine: Promise<[ArrayBuffer, ArrayBuffer | string]> | undefined
function loadEngine() {
  if (!engine)
    engine = Promise.all([asset(coreUrl), modelUrl.startsWith('data:') ? modelUrl : asset(modelUrl)]).catch(
      (error) => {
        engine = undefined
        throw error
      }
    )
  return engine
}

export async function readRegion(pdf: PDFDocumentProxy, page: number, box: Region, signal: AbortSignal) {
  const [sheet, [core, model]] = await Promise.all([pdf.getPage(page), loadEngine()])
  signal.throwIfAborted()
  const natural = sheet.getViewport({ scale: 1 })
  const { scale, width, height, x, y, pad } = regionRender(box, natural.width, natural.height)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const task = sheet.render({
    canvas,
    viewport: sheet.getViewport({ scale }),
    transform: [1, 0, 0, 1, x, y],
    background: '#fff',
  })
  const stopRender = () => task.cancel()
  signal.addEventListener('abort', stopRender, { once: true })
  try {
    await task.promise
  } finally {
    signal.removeEventListener('abort', stopRender)
  }
  signal.throwIfAborted()
  // Keep the border white. Adjacent words outside the selection must be excluded.
  const ink = canvas.getContext('2d')!
  ink.fillStyle = '#fff'
  ink.fillRect(0, 0, width, pad)
  ink.fillRect(0, height - pad, width, pad)
  ink.fillRect(0, 0, pad, height)
  ink.fillRect(width - pad, 0, pad, height)
  // Bundle the classic worker and its core together, including in a local file:// export.
  // Tesseract 6 builds a language URL from a directory and file name. Map only
  // that virtual path to our model blob, disabling all other worker requests.
  // A file:// worker cannot fetch a second opaque blob URL in every browser.
  // For a standalone export, carry the already-inlined model into the worker.
  const modelPath = typeof model === 'string' ? model : URL.createObjectURL(new Blob([model]))
  const bootstrap = `
    const localFetch=self.fetch.bind(self);
    const localModel=${JSON.stringify(modelPath)};
    self.fetch=path=>{
      if(typeof path==='string' && path.startsWith('data:'))return localFetch(path)
      if(path!==self.location.href+'/eng.traineddata.gz')throw Error('Unavailable OCR resource')
      return localFetch(localModel)
    };
  `
  const workerPath = URL.createObjectURL(
    new Blob([bootstrap, core, '\n;\n', workerSource], { type: 'text/javascript' })
  )
  let worker: Awaited<ReturnType<typeof createWorker>> | undefined
  let fail!: () => void
  const interrupted = new Promise<never>((_, reject) => {
    fail = () => reject(Error('OCR stopped'))
  })
  signal.addEventListener('abort', fail, { once: true })
  try {
    const initialize = createWorker('eng', OEM.LSTM_ONLY, {
      workerPath,
      workerBlobURL: false,
      corePath: workerPath + '#core.js',
      langPath: workerPath,
      cacheMethod: 'none',
      errorHandler: fail,
    }).then((value) => {
      if (signal.aborted) void value.terminate()
      return value
    })
    worker = await Promise.race([initialize, interrupted])
    signal.throwIfAborted()
    await Promise.race([
      worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK, user_defined_dpi: '300' }),
      interrupted,
    ])
    const { data } = await Promise.race([worker.recognize(canvas), interrupted])
    return normalizeExtract(data.text)
  } finally {
    signal.removeEventListener('abort', fail)
    void worker?.terminate()
    canvas.width = 0
    URL.revokeObjectURL(workerPath)
    if (typeof model !== 'string') URL.revokeObjectURL(modelPath)
  }
}
