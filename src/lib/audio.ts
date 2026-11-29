// Micro : niveau sonore, détection des pauses, hauteur de voix et enregistrement
// pour la réécoute. Tout reste dans l'iPad : rien n'est envoyé nulle part.

import { detectPitch, FRAME_MS, type Frame } from './voice.ts'

export interface VoiceStats {
  /** Instant de la première et de la dernière voix détectées (ms, horloge performance). */
  firstVoiceAt: number
  lastVoiceAt: number
  /** Durées des pauses (ms) entre deux passages parlés. */
  pauses: number[]
  voicedMs: number
}

export interface MicResult {
  stats: VoiceStats | null
  audioUrl: string | null
  /** Volume, voix et hauteur image par image (40 ms). */
  frames: Frame[]
}

export interface MicOptions {
  /**
   * Voix brute : sans gain automatique ni réduction de bruit, pour que
   * les écarts de volume (chuchoter, crier) restent mesurables.
   */
  raw?: boolean
}

const MAX_FRAMES = (5 * 60 * 1000) / FRAME_MS
const MIN_PAUSE_MS = 450
const HANGOVER_MS = 160

export class Mic {
  private ctx: AudioContext
  private stream: MediaStream | null = null
  private analyser: AnalyserNode | null = null
  private timer: number | null = null
  private recorder: MediaRecorder | null = null
  private chunks: Blob[] = []
  private buffer: Float32Array<ArrayBuffer> | null = null

  private calibrating: number[] = []
  private noiseFloor = 0.01
  private measuring = false
  private speaking = false
  private lastLoudAt = 0
  private silenceStart = 0
  private stats: VoiceStats = { firstVoiceAt: 0, lastVoiceAt: 0, pauses: [], voicedMs: 0 }
  private frames: Frame[] = []
  private opts: MicOptions

  /** Niveau courant, de 0 à 1, pour l'animation. */
  level = 0
  ready = false

  /** Le contexte audio doit être créé pendant le tap (règle d'iOS). */
  constructor(ctx: AudioContext, opts: MicOptions = {}) {
    this.ctx = ctx
    this.opts = opts
  }

  static createContext(): AudioContext | null {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return null
    const ctx = new Ctor()
    void ctx.resume()
    return ctx
  }

  async start(record: boolean): Promise<void> {
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: !this.opts.raw, autoGainControl: !this.opts.raw },
    })
    const source = this.ctx.createMediaStreamSource(this.stream)
    this.analyser = this.ctx.createAnalyser()
    this.analyser.fftSize = 2048
    source.connect(this.analyser)
    this.buffer = new Float32Array(this.analyser.fftSize)
    this.timer = window.setInterval(() => this.tick(), FRAME_MS)

    if (record && typeof MediaRecorder !== 'undefined') {
      const mime = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find((t) => MediaRecorder.isTypeSupported?.(t))
      try {
        this.recorder = new MediaRecorder(this.stream, mime ? { mimeType: mime } : undefined)
        this.chunks = []
        this.recorder.ondataavailable = (e) => e.data.size && this.chunks.push(e.data)
      } catch {
        this.recorder = null
      }
    }
    this.ready = true
  }

  /** Début de la mesure (au « Go ») : le bruit de fond a été mesuré pendant le compte à rebours. */
  begin() {
    if (this.calibrating.length) {
      const sorted = [...this.calibrating].sort((a, b) => a - b)
      this.noiseFloor = sorted[Math.floor(sorted.length * 0.6)]
    }
    this.stats = { firstVoiceAt: 0, lastVoiceAt: 0, pauses: [], voicedMs: 0 }
    this.frames = []
    this.speaking = false
    this.measuring = true
    try {
      this.recorder?.start(250)
    } catch {
      this.recorder = null
    }
  }

  private tick() {
    if (!this.analyser || !this.buffer) return
    this.analyser.getFloatTimeDomainData(this.buffer)
    let sum = 0
    for (let k = 0; k < this.buffer.length; k++) sum += this.buffer[k] * this.buffer[k]
    const rms = Math.sqrt(sum / this.buffer.length)
    this.level = Math.min(1, this.level * 0.6 + Math.min(1, rms * 12) * 0.4)

    if (!this.measuring) {
      this.calibrating.push(rms)
      if (this.calibrating.length > 200) this.calibrating.shift()
      return
    }

    const now = performance.now()
    const threshold = Math.max(this.noiseFloor * 2.6, 0.012)
    const loud = rms > threshold
    if (this.frames.length < MAX_FRAMES) {
      this.frames.push({
        t: now,
        db: 20 * Math.log10(rms + 1e-9),
        voiced: loud,
        f0: loud ? detectPitch(this.buffer, this.ctx.sampleRate) : 0,
      })
    }
    if (loud) {
      this.lastLoudAt = now
      if (!this.speaking) {
        this.speaking = true
        if (!this.stats.firstVoiceAt) this.stats.firstVoiceAt = now
        else if (this.silenceStart) {
          const gap = now - this.silenceStart
          if (gap >= MIN_PAUSE_MS) this.stats.pauses.push(gap)
        }
      }
      this.stats.voicedMs += FRAME_MS
      this.stats.lastVoiceAt = now
    } else if (this.speaking && now - this.lastLoudAt > HANGOVER_MS) {
      this.speaking = false
      this.silenceStart = this.lastLoudAt
    }
  }

  /** Durée du silence en cours (ms), une fois qu'on a commencé à parler. */
  silenceMs(): number {
    if (!this.measuring || !this.stats.firstVoiceAt || this.speaking) return 0
    return performance.now() - this.lastLoudAt
  }

  async stop(): Promise<MicResult> {
    this.measuring = false
    if (this.timer !== null) clearInterval(this.timer)
    this.timer = null
    let audioUrl: string | null = null
    if (this.recorder && this.recorder.state !== 'inactive') {
      const rec = this.recorder
      audioUrl = await new Promise<string | null>((resolve) => {
        rec.onstop = () => {
          const type = rec.mimeType || this.chunks[0]?.type || 'audio/mp4'
          resolve(this.chunks.length ? URL.createObjectURL(new Blob(this.chunks, { type })) : null)
        }
        try {
          rec.stop()
        } catch {
          resolve(null)
        }
      })
    }
    this.release()
    return { stats: this.stats.firstVoiceAt ? this.stats : null, audioUrl, frames: this.frames }
  }

  release() {
    if (this.timer !== null) clearInterval(this.timer)
    this.timer = null
    this.stream?.getTracks().forEach((t) => t.stop())
    this.stream = null
    void this.ctx.close().catch(() => undefined)
  }
}
