// Both APIs are optional. Never try a default speech service or a remote model.
type LocalRecognizer = {
  lang: string
  processLocally: boolean
  continuous: boolean
  interimResults: boolean
  onresult: (event: { results: ArrayLike<{ 0: { transcript: string } }> }) => void
  onerror: () => void
  onend: () => void
  start: (track: MediaStreamTrack) => void
  stop: () => void
  abort: () => void
}
type LanguagePack = 'available' | 'unavailable' | 'downloadable' | 'downloading'
type SpeechOptions = { langs: string[]; processLocally: true }
type Recognizer = {
  new (): LocalRecognizer
  available: (opts: SpeechOptions) => Promise<LanguagePack>
  install?: (opts: SpeechOptions) => Promise<boolean>
}

type Proofreader = {
  availability: (opts: { expectedInputLanguages: string[] }) => Promise<string>
  create: (opts: { expectedInputLanguages: string[] }) => Promise<{
    proofread: (input: string) => Promise<{ correctedInput: string }>
    destroy?: () => void
  }>
}
type Device = {
  SpeechRecognition?: Recognizer
  webkitSpeechRecognition?: Recognizer
  Proofreader?: Proofreader
}

const browser = () => globalThis as Device
const recognizer = () => browser().SpeechRecognition || browser().webkitSpeechRecognition
const localOptions: SpeechOptions = { langs: ['en-US'], processLocally: true }

export async function localSpeech(install = false): Promise<LanguagePack> {
  try {
    const API = recognizer()
    if (!API?.available || !('processLocally' in new API())) return 'unavailable'
    if (install && !(await API.install?.(localOptions))) return 'unavailable'
    const state = await API.available(localOptions)
    return state === 'downloadable' && !API.install ? 'unavailable' : state
  } catch {
    return 'unavailable'
  }
}

export function transcribeTrack(track: MediaStreamTrack) {
  const API = recognizer()
  if (!API?.available || track.kind !== 'audio' || track.readyState !== 'live') return
  const recognizerInstance = new API()
  if (!('processLocally' in recognizerInstance)) return
  recognizerInstance.processLocally = true
  if (recognizerInstance.processLocally !== true) return
  recognizerInstance.lang = 'en-US'
  recognizerInstance.continuous = true
  recognizerInstance.interimResults = true
  let text = '',
    ended = false,
    partial = false,
    stopping = false
  let finish: () => void
  const finished = new Promise<void>((resolve) => {
    finish = resolve
  })
  recognizerInstance.onresult = (event) => {
    const raw = Array.from(event.results, (r) => r[0].transcript.trim())
      .join(' ')
      .trim()
    if (raw) text = raw
  }
  recognizerInstance.onerror = () => {
    partial = true
  }
  recognizerInstance.onend = () => {
    ended = true
    partial = partial || !stopping
    finish()
  }
  recognizerInstance.start(track)
  return async () => {
    stopping = true
    if (!ended) {
      try {
        recognizerInstance.stop()
      } catch {
        partial = true
      }
      await Promise.race([finished, new Promise((resolve) => setTimeout(resolve, 1200))])
      if (!ended) {
        partial = true
        try {
          recognizerInstance.abort()
        } catch {}
      }
    }
    return { text, partial }
  }
}

export const hasProofreader = () => typeof browser().Proofreader?.availability === 'function'

export async function deviceProofread(text: string) {
  const API = browser().Proofreader
  const options = { expectedInputLanguages: ['en'] }
  // Use the installed model only. Do not start a model download in the background.
  if (!API || (await API.availability(options)) !== 'available') return
  const session = await API.create(options)
  try {
    const result = await session.proofread(text)
    return typeof result.correctedInput === 'string' ? result.correctedInput : undefined
  } finally {
    session.destroy?.()
  }
}
