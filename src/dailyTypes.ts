export type TaskQuestion = {
  stem: string
  answer: string
  alternatives?: string[]
  evidence: number[]
  quote?: string
  why: string
  pair?: [string, string]
  choices?: string[]
  syntax?: string
}
export type TaskGroup = {
  type: string
  instruction: string
  options?: string[]
  labels?: string[]
  reusable?: boolean
  unordered?: boolean
  limit?: number
  numbers?: boolean
  context?: string
  diagram?: string
  qs: TaskQuestion[]
}
export type DailyUnit = {
  id: string
  kind: 'reading' | 'listening'
  part: 1 | 2 | 3 | 4
  set: 1 | 2
  title: string
  topic: string
  lines: string[]
  speakers?: number[]
  groups: TaskGroup[]
}
