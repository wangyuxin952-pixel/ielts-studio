export type Library = 'system' | 'mine'
export type WordSkill = 'reading' | 'listening' | 'writing' | 'speaking'
export type Word = {
  id: string
  word: string
  zh: string
  phonetic?: string
  level?: number
  topic?: string
  example?: string
  translation?: string
  collocation?: string
  synonym?: string
  derivatives?: string
  usage?: string
  skills?: WordSkill[]
  source?: string
  note?: string
  added?: number
}
export type Mode = 'card' | 'meaning' | 'english' | 'spell' | 'listen' | 'cloze' | 'synonym' | 'mixed'
export type Attempt = {
  id: string
  at: number
  wordId: string
  library: Library
  mode: Mode
  correct: boolean
  rating?: 0 | 1 | 2 | 3
  answer?: string
  expected?: string
}
export type SessionConfig = {
  id: string
  library: Library
  words: Word[]
  pool: Word[]
  kind: 'learn' | 'review' | 'practice' | 'test'
  mode: Mode
  seconds: number
  group?: number
  weak?: Record<string, Mode[]>
}
