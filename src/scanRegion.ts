export type Region = [left: number, top: number, width: number, height: number]
export type Point = [number, number]
export type StudySource = { paperId: string; number: number; review: boolean; timed: boolean }

export function regionFrom(a: Point, b: Point, width: number, height: number): Region | undefined {
  if (width <= 0 || height <= 0 || ![...a, ...b, width, height].every(Number.isFinite)) return
  const clamp = (x: number) => Math.max(0, Math.min(1, x))
  const [x1, y1] = a.map(clamp)
  const [x2, y2] = b.map(clamp)
  const w = Math.abs(x2 - x1)
  const h = Math.abs(y2 - y1)
  if (w * width < 4 || h * height < 4) return
  return [Math.min(x1, x2), Math.min(y1, y2), w, h]
}

// Rotate and zoom using PDF.js' viewport, never the pixels shown on a small screen.
export function regionRender([left, top, width, height]: Region, w: number, h: number) {
  const dx = w * width
  const dy = h * height
  const scale = Math.min(4, Math.sqrt(2400000 / (dx * dy)), 4096 / Math.max(dx, dy))
  const pad = 12
  return {
    scale,
    pad,
    width: Math.ceil(dx * scale) + pad * 2,
    height: Math.ceil(dy * scale) + pad * 2,
    x: pad - left * w * scale,
    y: pad - top * h * scale,
  }
}

export function studyKey(page: number, study?: StudySource) {
  // Account, book and file fingerprint are already part of the surrounding IndexedDB key.
  return JSON.stringify(study ? ['extract', study.paperId, study.number] : ['extract', page])
}

export function normalizeExtract(raw: string) {
  return raw.normalize('NFKC').replace(/\s+/g, ' ').trim().slice(0, 2000)
}

export function termOf(raw: string) {
  const term = raw.trim().replace(/^[^a-z]+|[^a-z]+$/gi, '')
  return /^[a-z][a-z ’'-]{0,119}$/i.test(term) && term.split(/\s+/).length <= 7 ? term : ''
}
