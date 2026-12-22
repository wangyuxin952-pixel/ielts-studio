// Keys are parsed from the learner's selected file or pasted text, never bundled.
export type Responses = Record<number, string>
export type Marks = Record<number, boolean>
type KeyItem = { ids: number[]; accepted: string[] }
export type AnswerKey = Record<number, KeyItem>
type Source = 'manual' | 'large' | 'skill' | 'listening'

export const questionRange = (first: number, last: number) =>
  Array.from({ length: last - first + 1 }, (_, i) => first + i)

const tidy = (text: string) =>
  text
    .normalize('NFKC')
    .replace(/[\u2010-\u2015−]/g, '-')
    .replace(/\u00ad/g, '')
    .replace(/[‘’]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()

// Keep spelling and word order significant, including intra-word hyphens.
function matches(text: string, accepted: string[]) {
  const attempt = tidy(text).toLowerCase()
  if (!attempt) return false
  const expanded: Record<string, string> = {
    t: 'true',
    f: 'false',
    y: 'yes',
    n: 'no',
    ng: 'not given',
    'n/g': 'not given',
  }
  return accepted.some((item) => {
    const correct = tidy(item).toLowerCase()
    if (correct === attempt || expanded[attempt] === correct) return true
    // Allow digit grouping and range spacing without losing decimal points.
    const number = (s: string) =>
      s
        .replace(/(\d),(?=\d{3}\b)/g, '$1')
        .replace(/(\d)\s+(?=\d)/g, '$1')
        .replace(/\s*-\s*/g, '-')
    return /\d/.test(correct) && number(correct) === number(attempt)
  })
}

// Expand short optional phrases and alternatives such as "(a/the) desk",
// "tea/coffee beans" and "fresh fibre/fiber". Avoid expanding unrelated words.
function alternatives(input: string): string[] {
  const result = new Set<string>()
  for (const raw of input.split(/\s+\/\s+|[■▪◼︎|；;]|\s+OR\s+/)) {
    const s = tidy(raw)
    if (!s) continue
    const optional = s.match(/^(.*?)\(([^()]+)\)(.*)$/)
    if (optional) {
      const [, start, middle, end] = optional
      for (const token of ['', ...middle.split('/')]) {
        const phrase = tidy(start + token + end)
        if (phrase) result.add(phrase)
      }
      continue
    }
    const split = s.match(/^(.*?)(\S+?\/\S+)(\s+.*)?$/)
    if (split) {
      for (const part of split[2].split('/')) if (part) result.add(tidy(split[1] + part + (split[3] || '')))
    } else for (const part of s.split('/')) if (part.trim()) result.add(part.trim())
  }
  return [...result]
}

function stemAnswer(s: string, source: Source) {
  // The official letter/heading sheets also print the matching description.
  if (source === 'skill') {
    const choice = s.match(/^([A-Z]|[ivxl]+)\s+(?:[■▪◼]|[A-Z])/)
    if (choice) return choice[1]
  }
  return s
}

// The listening booklets wrap long entries and have nested optional units.
// Expand only the bounded alternatives in these publisher-supplied sheets.
function listeningLines(raw: string) {
  const result: string[] = []
  const full = /LISTENING SAMPLE TEST/i.test(raw)
  for (const value of raw.split(/\r?\n/)) {
    const s = tidy(value)
    if (!s || /^SECTION \d+$|^Page \d+ of \d+/i.test(s)) continue
    if (/^Words in brackets/i.test(s)) break
    if (/^\d{1,2}(?:\s*&\s*\d+)?(?:\.\s+|\s+)/.test(s)) result.push(s)
    else if (result.length && (full || s.startsWith('/') || result.at(-1)?.endsWith('/')))
      result[result.length - 1] += ' ' + s
    else if (result.length) result.push(s)
  }
  return result
}
function listeningVariants(s: string) {
  const answers = new Set<string>()
  for (const value of s
    .replace(/⁄/g, '∕')
    .replace(/\s+\/(?=\d)/g, ' / ')
    .split(/\s+\/\s+/)) {
    let choices = ['']
    for (const token of value.trim().split(/\s+/)) {
      const expanded: string[] = []
      const optional = token.startsWith('(') && token.endsWith(')')
      for (const v of (optional ? token.slice(1, -1) : token).split('/')) {
        const group = v.match(/^(.*?)\(([^()]+)\)(.*)$/)
        if (group) {
          expanded.push(group[1] + group[2] + group[3], group[1] + (group[2] === '-' ? ' ' : '') + group[3])
        } else expanded.push(v)
      }
      if (optional) expanded.push('')
      if (expanded.length * choices.length > 256) return []
      choices = choices.flatMap((prefix) => expanded.map((part) => tidy(prefix + ' ' + part)))
    }
    for (const choice of choices)
      if (choice) {
        const normal = choice.replace(/∕/g, '/')
        answers.add(normal)
        if (/^\d/.test(normal)) answers.add(normal.replace(/(\d)\s+(?=[a-z])/i, '$1'))
      }
  }
  return [...answers]
}

/** Return null rather than marking against incomplete or ambiguously numbered input. */
export function parseAnswerKey(
  raw: string,
  first: number,
  last: number,
  source: Source = 'manual'
): AnswerKey | null {
  if (first < 1 || last < first || last > 40 || raw.length > 50000) return null
  const lines = source === 'listening' ? listeningLines(raw) : raw.split(/\r?\n/).map(tidy).filter(Boolean)
  const rows: AnswerKey = {}
  let group: { ids: number[]; parts: string[] } | undefined
  const activeStart = source === 'large' ? 1 : first
  const activeEnd = source === 'large' ? 40 : last
  function put(ids: number[], parts: string[]) {
    if (ids.length !== parts.length || new Set(ids).size !== ids.length) return false
    for (const [i, id] of ids.entries()) {
      if (id < activeStart || id > activeEnd || rows[id]) return false
      const accepted =
        source === 'listening' ? listeningVariants(parts[i]) : alternatives(stemAnswer(parts[i], source))
      if (!accepted.length || accepted.some((a) => a.length > 140)) return false
      rows[id] = { ids, accepted }
    }
    return true
  }
  const numbered = /^(\d{1,2})(?:\s*&\s*(\d{1,2}))?(?:\s*[.、):：]\s*|\s+)(.*)$/
  if (source === 'manual' && lines.length === last - first + 1 && !lines.some((s) => numbered.test(s))) {
    return lines.every((s, i) => put([first + i], [s])) ? rows : null
  }
  for (const line of lines) {
    if (/^(?:page\s+\d+\s+of\s+\d+|ielts\.org|reading passage \d+)$/i.test(line)) continue
    const num = line.match(numbered)
    if (num) {
      if (group) return null
      const [, n, m, rawText] = num
      if (!m) {
        if (!put([+n], [rawText])) return null
        continue
      }
      const text = rawText.replace(/^in either order\s*:?\s*/i, '')
      group = { ids: [+n, +m], parts: text ? text.split(/\s*[,，]\s*/) : [] }
    } else if (group) {
      group.parts.push(line.replace(/^[-•]\s*/, ''))
    } else if (source === 'manual') return null
    if (group && group.parts.length >= group.ids.length) {
      if (!put(group.ids, group.parts)) return null
      group = undefined
    }
  }
  if (group || !questionRange(activeStart, activeEnd).every((n) => rows[n])) return null
  return Object.fromEntries(questionRange(first, last).map((n) => [n, rows[n]]))
}

export function markAnswers(key: AnswerKey, responses: Responses): Marks {
  const marks: Marks = {}
  for (const { ids } of Object.values(key)) {
    if (ids[0] in marks) continue
    // One answer can earn at most one mark. Reassign earlier matches when two
    // rows share a valid alternative but only one fits the second response.
    const assigned = new Map<number, number>()
    function place(n: number, tried: Set<number>): boolean {
      for (const slot of ids) {
        if (tried.has(slot) || !key[slot] || !matches(responses[n] || '', key[slot].accepted)) continue
        tried.add(slot)
        const previous = assigned.get(slot)
        if (previous === undefined || place(previous, tried)) {
          assigned.set(slot, n)
          return true
        }
      }
      return false
    }
    for (const n of ids) marks[n] = place(n, new Set())
  }
  return marks
}

export function gradeStats(ids: number[], marks: Marks) {
  const checked = ids.filter((n) => typeof marks[n] === 'boolean')
  const wrong = checked.filter((n) => !marks[n])
  return { total: ids.length, checked: checked.length, correct: checked.length - wrong.length, wrong }
}

// Keep a drill's original numbering. Never grade part of an unordered group.
export function selectAnswers(table: AnswerKey, ids: number[]): AnswerKey | undefined {
  const active = new Set(ids)
  if (!ids.every((n) => table[n]?.ids.every((i) => active.has(i)))) return
  return Object.fromEntries(ids.map((id) => [id, table[id]]))
}
