// Reconnaissance vocale du navigateur (dictée d'Apple sur iPad, gratuite).
// Safari coupe parfois l'écoute après un silence : on relance
// automatiquement et on recolle les morceaux.

type SpeechRecognitionCtor = new () => any

function getCtor(): SpeechRecognitionCtor | null {
  const w = window as any
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

export function speechRecognitionSupported(): boolean {
  return typeof window !== 'undefined' && getCtor() !== null
}

export type SpeechErrorKind = 'not-allowed' | 'audio-capture' | 'network' | 'other'

export interface RecognizerCallbacks {
  onText: (text: string) => void
  onError: (kind: SpeechErrorKind, raw: string) => void
}

export class Recognizer {
  private rec: any = null
  private active = false
  private committed = ''
  private session = ''
  private endResolvers: (() => void)[] = []
  private restarts = 0
  firstResultAt = 0
  lastResultAt = 0
  /** Texte entendu au fil du temps, pour dater les mots après coup. */
  samples: { t: number; text: string }[] = []
  private cb: RecognizerCallbacks

  constructor(cb: RecognizerCallbacks) {
    this.cb = cb
  }

  get text(): string {
    return (this.committed + ' ' + this.session).trim()
  }

  /** À appeler directement dans un geste (tap) de l'utilisatrice. */
  start() {
    this.active = true
    this.committed = ''
    this.session = ''
    this.firstResultAt = 0
    this.lastResultAt = 0
    this.restarts = 0
    this.samples = []
    this.spawn()
  }

  /** Oublie ce qui a été entendu jusqu'ici (fin du compte à rebours). */
  reset() {
    this.committed = ''
    this.session = ''
    this.firstResultAt = 0
    this.lastResultAt = 0
    this.samples = []
    this.baselineSession = true
  }

  private baselineSession = false
  private sessionOffset = 0

  private spawn() {
    const Ctor = getCtor()
    if (!Ctor) return
    const rec = new Ctor()
    rec.lang = 'fr-FR'
    rec.continuous = true
    rec.interimResults = true
    rec.maxAlternatives = 1
    this.sessionOffset = 0

    rec.onresult = (e: any) => {
      const results = Array.from(e.results as ArrayLike<any>)
      if (this.baselineSession) {
        // Tout ce qui précède le « Go » est ignoré.
        this.sessionOffset = results.filter((r: any) => r.isFinal).length
        this.baselineSession = false
      }
      const parts: string[] = []
      for (let k = this.sessionOffset; k < results.length; k++) parts.push(results[k][0].transcript)
      this.session = parts.join(' ').replace(/\s+/g, ' ').trim()
      const now = performance.now()
      if (this.session) {
        if (!this.firstResultAt) this.firstResultAt = now
        this.lastResultAt = now
        const text = this.text
        if (this.samples[this.samples.length - 1]?.text !== text) this.samples.push({ t: now, text })
      }
      this.cb.onText(this.text)
    }

    rec.onerror = (e: any) => {
      const err = String(e.error ?? '')
      if (err === 'no-speech' || err === 'aborted') return
      if (err === 'not-allowed' || err === 'service-not-allowed') {
        this.active = false
        this.cb.onError('not-allowed', err)
      } else if (err === 'audio-capture') {
        this.cb.onError('audio-capture', err)
      } else if (err === 'network') {
        this.cb.onError('network', err)
      } else {
        this.cb.onError('other', err)
      }
    }

    rec.onend = () => {
      this.committed = this.text
      this.session = ''
      this.baselineSession = false
      if (this.active && this.restarts < 60) {
        this.restarts++
        setTimeout(() => this.active && this.spawn(), 60)
      } else {
        this.rec = null
        this.endResolvers.splice(0).forEach((r) => r())
      }
    }

    this.rec = rec
    try {
      rec.start()
    } catch {
      // Déjà démarré : on ignore.
    }
  }

  /** Arrête l'écoute et rend tout le texte entendu. */
  stop(): Promise<string> {
    this.active = false
    if (!this.rec) return Promise.resolve(this.text)
    return new Promise((resolve) => {
      const done = () => resolve(this.text)
      const timer = setTimeout(() => {
        this.endResolvers = []
        this.abort()
        done()
      }, 1800)
      this.endResolvers.push(() => {
        clearTimeout(timer)
        done()
      })
      try {
        this.rec.stop()
      } catch {
        clearTimeout(timer)
        done()
      }
    })
  }

  abort() {
    this.active = false
    try {
      this.rec?.abort()
    } catch {
      /* rien */
    }
    this.rec = null
  }
}

// --- Synthèse vocale : pour écouter un mot ou un modèle de lecture. ---

export type VoiceKind = 'default' | 'grave' | 'aigu'

const cachedVoices: Partial<Record<VoiceKind, SpeechSynthesisVoice | null>> = {}

function frenchVoice(kind: VoiceKind = 'default'): SpeechSynthesisVoice | null {
  const cached = cachedVoices[kind]
  if (cached) return cached
  const voices = window.speechSynthesis?.getVoices() ?? []
  const fr = voices.filter((v) => v.lang?.toLowerCase().startsWith('fr'))
  const frFR = fr.filter((v) => /fr-FR/i.test(v.lang))
  const pick = (re: RegExp) => frFR.find((v) => re.test(v.name)) ?? fr.find((v) => re.test(v.name))
  const male = /thomas|daniel|nicolas|jacques|henri|paul|grandpa|eddy|reed|rocko/i
  const female = /amélie|amelie|audrey|aurélie|aurelie|marie|julie|céline|celine|virginie|flo|sandy|shelley/i
  const voice =
    kind === 'grave'
      ? pick(male)
      : kind === 'aigu'
        ? pick(female)
        : frFR.find((v) => /premium|enhanced|amélie|thomas|audrey|aurélie/i.test(v.name))
  cachedVoices[kind] = voice ?? frFR[0] ?? fr[0] ?? null
  return cachedVoices[kind] ?? null
}

/**
 * iOS n'accepte la synthèse vocale qu'après un premier essai pendant un tap :
 * on prononce un blanc silencieux pour la débloquer.
 */
export function unlockSpeech() {
  if (!speechSynthesisSupported()) return
  const u = new SpeechSynthesisUtterance(' ')
  u.volume = 0
  window.speechSynthesis.speak(u)
}

export function speechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window
}

export function speak(text: string, rate = 0.9, onEnd?: () => void, kind: VoiceKind = 'default') {
  if (!speechSynthesisSupported()) return
  window.speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = 'fr-FR'
  u.rate = rate
  // Si une seule voix est disponible, on la rend plus grave ou plus aiguë.
  if (kind === 'grave') u.pitch = 0.85
  if (kind === 'aigu') u.pitch = 1.15
  const v = frenchVoice(kind)
  if (v) u.voice = v
  if (onEnd) {
    u.onend = onEnd
    u.onerror = onEnd
  }
  window.speechSynthesis.speak(u)
}

export function stopSpeaking() {
  if (speechSynthesisSupported()) window.speechSynthesis.cancel()
}
