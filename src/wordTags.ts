import type { Word, WordSkill } from './types.ts'

export const skillLabels: Record<WordSkill, string> = {
  reading: '阅读',
  listening: '听力',
  writing: '写作',
  speaking: '口语',
}

export const wordSkills = Object.keys(skillLabels) as WordSkill[]
const sourceHints: Record<WordSkill, RegExp> = {
  reading: /阅读|精读|\b(reading|passage)\b/i,
  listening: /听力|精听|听写|\blistening\b/i,
  writing: /写作|作文|\bwriting\b|\btask\s*[12]\b/i,
  speaking: /口语|跟读|复说|\bspeaking\b/i,
}

// Missing skills denotes an older entry. An explicit [] means the learner removed all tags.
export function skillsOf({ skills, source = '' }: Pick<Word, 'skills' | 'source'>): WordSkill[] {
  return wordSkills.filter((skill) =>
    Array.isArray(skills) ? skills.includes(skill) : sourceHints[skill].test(source)
  )
}
export const skillText = (word: Word) =>
  skillsOf(word)
    .map((skill) => skillLabels[skill])
    .join('、')

export function sourcesOf(source?: string) {
  return (source || '')
    .split(/\s+\/\s+/)
    .map((s) => s.trim())
    .filter(Boolean)
}
export function mergeSources(a?: string, b?: string) {
  return Array.from(new Set([...sourcesOf(a), ...sourcesOf(b)])).join(' / ') || '自主添加'
}

export function matchesTag(word: Word, skill: string, source: string) {
  if (source && !sourcesOf(word.source || '自主添加').includes(source)) return false
  if (!skill) return true
  const tags = skillsOf(word)
  return skill === 'none' ? tags.length === 0 : tags.some((label) => label === skill)
}

export function withContext(words: Word[], notes: Record<string, Partial<Word>>): Word[] {
  return words.map((word) => (Object.hasOwn(notes, word.word) ? { ...word, ...notes[word.word] } : word))
}

export function hasContext(w: Word) {
  return !!(w.example && w.translation && w.synonym && w.collocation && w.derivatives && w.usage)
}
