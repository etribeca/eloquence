import { useCallback, useEffect, useRef, useState } from 'react'
import { Mic } from './audio.ts'
import { Recognizer, speechRecognitionSupported, type SpeechErrorKind } from './speech.ts'
import type { Timing } from './analysis.ts'
import type { Frame } from './voice.ts'

export type RecPhase = 'idle' | 'countdown' | 'recording' | 'processing'

export interface RecordingOutput {
  transcript: string
  timing: Timing
  audioUrl: string | null
  recognition: boolean
  /** Texte entendu au fil du temps (horloge performance, ms). */
  samples: { t: number; text: string }[]
  /** Analyse du micro image par image (vide sans micro). */
  frames: Frame[]
}

interface Options {
  countdown?: number
  audio: boolean
  record: boolean
  /** Voix brute (sans gain automatique) pour mesurer les nuances de volume. */
  raw?: boolean
  /** Appelé si la dictée et le micro se gênent : on coupe l'analyse audio. */
  onAudioConflict?: () => void
}

const ERRORS: Record<SpeechErrorKind, string> = {
  'not-allowed':
    'La dictée est bloquée. Sur iPad : Réglages › Général › Clavier › active « Dictée », puis autorise le micro pour Safari.',
  'audio-capture': 'Le micro est déjà utilisé par une autre app.',
  network: 'La dictée a besoin d’une connexion pour démarrer. Vérifie le Wi-Fi.',
  other: 'La dictée s’est interrompue. Réessaie.',
}

export function useRecorder(opts: Options) {
  const [phase, setPhase] = useState<RecPhase>('idle')
  const [count, setCount] = useState(0)
  const [transcript, setTranscript] = useState('')
  const [elapsed, setElapsed] = useState(0)
  const [level, setLevel] = useState(0)
  const [error, setError] = useState<string | null>(null)

  const recRef = useRef<Recognizer | null>(null)
  const micRef = useRef<Mic | null>(null)
  const startedAt = useRef(0)
  const timers = useRef<number[]>([])
  const raf = useRef<number | null>(null)
  const phaseRef = useRef<RecPhase>('idle')
  const optsRef = useRef(opts)
  optsRef.current = opts
  const recognition = speechRecognitionSupported()

  const setP = (p: RecPhase) => {
    phaseRef.current = p
    setPhase(p)
  }

  const clearTimers = () => {
    timers.current.forEach((t) => clearTimeout(t))
    timers.current = []
    if (raf.current !== null) cancelAnimationFrame(raf.current)
    raf.current = null
  }

  const loop = useCallback(() => {
    const mic = micRef.current
    setLevel(mic ? mic.level : 0)
    if (phaseRef.current === 'recording') setElapsed((performance.now() - startedAt.current) / 1000)
    raf.current = requestAnimationFrame(loop)
  }, [])

  const begin = useCallback(() => {
    startedAt.current = performance.now()
    recRef.current?.reset()
    micRef.current?.begin()
    setTranscript('')
    setElapsed(0)
    setP('recording')
  }, [])

  /** À appeler dans le gestionnaire du tap. */
  const start = useCallback(() => {
    if (phaseRef.current !== 'idle') return
    setError(null)
    setTranscript('')
    setElapsed(0)
    const { audio, record } = optsRef.current

    if (recognition) {
      const rec = new Recognizer({
        onText: (t) => {
          if (phaseRef.current === 'recording') setTranscript(t)
        },
        onError: (kind) => {
          if (kind === 'audio-capture' && micRef.current) {
            // Conflit dictée / micro : on garde la dictée, plus importante.
            micRef.current.release()
            micRef.current = null
            optsRef.current.onAudioConflict?.()
            return // la dictée se relance d'elle-même
          }
          setError(ERRORS[kind])
          if (kind === 'not-allowed') cancel()
        },
      })
      recRef.current = rec
      rec.start()
    }

    if (audio || record || !recognition) {
      const ctx = Mic.createContext()
      if (ctx && navigator.mediaDevices && "getUserMedia" in navigator.mediaDevices) {
        const mic = new Mic(ctx, { raw: optsRef.current.raw })
        micRef.current = mic
        mic.start(record).catch(() => {
          micRef.current = null
          if (!recognition) setError('Impossible d’accéder au micro. Autorise-le dans les réglages de Safari.')
        })
      }
    }

    const n = optsRef.current.countdown ?? 3
    raf.current = requestAnimationFrame(loop)
    if (n <= 0) {
      begin()
      return
    }
    setCount(n)
    setP('countdown')
    for (let k = 1; k <= n; k++) {
      timers.current.push(
        window.setTimeout(() => {
          if (k === n) begin()
          else setCount(n - k)
        }, k * 900),
      )
    }
  }, [begin, loop, recognition])

  const stop = useCallback(async (): Promise<RecordingOutput | null> => {
    if (phaseRef.current !== 'recording') return null
    const stoppedAt = performance.now()
    setP('processing')
    const rec = recRef.current
    const mic = micRef.current
    const firstResultAt = rec?.firstResultAt ?? 0
    const [text, micResult] = await Promise.all([
      rec ? rec.stop() : Promise.resolve(''),
      mic ? mic.stop() : Promise.resolve({ stats: null, audioUrl: null, frames: [] }),
    ])
    const samples = rec?.samples ?? []
    const lastResultAt = rec?.lastResultAt ?? 0
    clearTimers()
    recRef.current = null
    micRef.current = null
    setLevel(0)
    setTranscript(text)
    setP('idle')
    return {
      transcript: text,
      recognition,
      audioUrl: micResult.audioUrl,
      samples,
      frames: micResult.frames,
      timing: {
        startedAt: startedAt.current,
        stoppedAt,
        firstResultAt,
        lastResultAt,
        voice: micResult.stats,
      },
    }
  }, [recognition])

  const cancel = useCallback(() => {
    clearTimers()
    recRef.current?.abort()
    recRef.current = null
    micRef.current?.release()
    micRef.current = null
    setLevel(0)
    setP('idle')
  }, [])

  useEffect(() => () => cancel(), [cancel])

  /** Silence en cours (ms) mesuré par le micro, ou null si le micro est absent. */
  const silence = useCallback((): number | null => (micRef.current?.ready ? micRef.current.silenceMs() : null), [])
  /** Instant du « Go » (horloge performance). */
  const startedAtMs = useCallback(() => startedAt.current, [])

  return { phase, count, transcript, elapsed, level, error, recognition, start, stop, cancel, setError, silence, startedAtMs }
}
