import type { DailyUnit } from './dailyTypes.ts'
import { dailyListeningA } from './dailyListeningA.ts'
import { dailyListeningB } from './dailyListeningB.ts'

export const dailyListening: DailyUnit[] = [...dailyListeningA, ...dailyListeningB]
