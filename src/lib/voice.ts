// Analyse de la voix image par image : volume, voix ou silence, hauteur (F0).
// Fonctions pures, testables sans micro.

export const FRAME_MS = 40

export interface Frame {
  /** Instant de l'image (ms, horloge performance). */
  t: number
  /** Volume en décibels (0 dB = pleine échelle). */
  db: number
  voiced: boolean
  /** Hauteur fondamentale en Hz, 0 si non mesurée (silence, chuchotement). */
  f0: number
}

export interface Run {
  start: number
  end: number
}

/**
 * Hauteur de la voix par la méthode YIN, sur un signal sous-échantillonné
 * par deux (assez léger pour tourner 25 fois par seconde sur un iPad).
 */
export function detectPitch(buf: Float32Array, sampleRate: number): number {
  const step = sampleRate > 30000 ? 2 : 1
  const sr = sampleRate / step
  const n = Math.floor(buf.length / step)
  const x = new Float32Array(n)
  for (let i = 0; i < n; i++) x[i] = buf[i * step]
  const minLag = Math.floor(sr / 600)
  const maxLag = Math.min(Math.floor(sr / 75), Math.floor(n / 2))
  const w = n - maxLag
  if (w < 64) return 0
  const d = new Float32Array(maxLag + 1)
  for (let tau = 1; tau <= maxLag; tau++) {
    let sum = 0
    for (let i = 0; i < w; i++) {
      const diff = x[i] - x[i + tau]
      sum += diff * diff
    }
    d[tau] = sum
  }
  // Différence cumulée normalisée.
  let running = 0
  const cmnd = new Float32Array(maxLag + 1)
  cmnd[0] = 1
  for (let tau = 1; tau <= maxLag; tau++) {
    running += d[tau]
    cmnd[tau] = running > 0 ? (d[tau] * tau) / running : 1
  }
  const THRESHOLD = 0.18
  let tau = -1
  for (let t = minLag; t <= maxLag; t++) {
    if (cmnd[t] < THRESHOLD) {
      while (t + 1 <= maxLag && cmnd[t + 1] < cmnd[t]) t++
      tau = t
      break
    }
  }
  if (tau < 0) return 0
  // Interpolation parabolique autour du minimum.
  let better = tau
  if (tau > 1 && tau < maxLag) {
    const a = cmnd[tau - 1]
    const b = cmnd[tau]
    const c = cmnd[tau + 1]
    const den = a + c - 2 * b
    if (den !== 0) better = tau + (a - c) / (2 * den)
  }
  const f = sr / better
  return f >= 75 && f <= 600 ? f : 0
}

/** Hauteur en demi-tons (référence 100 Hz), pour comparer des voix. */
export function semitones(hz: number): number {
  return 12 * Math.log2(hz / 100)
}

function quantile(sorted: number[], q: number): number {
  if (!sorted.length) return NaN
  const pos = (sorted.length - 1) * q
  const lo = Math.floor(pos)
  const hi = Math.ceil(pos)
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo)
}

export interface VoiceProfile {
  voicedMs: number
  /** Volume moyen des passages parlés (dB). */
  db: number | null
  /** Hauteur médiane (demi-tons) et étendue p10–p90. */
  pitch: number | null
  pitchRange: number | null
  pitchHz: number | null
  /** Part des images parlées où une hauteur a été trouvée (faible = chuchoté). */
  pitchedRatio: number
}

export function voiceProfile(frames: Frame[], from = -Infinity, to = Infinity): VoiceProfile {
  const voiced = frames.filter((f) => f.voiced && f.t >= from && f.t <= to)
  if (!voiced.length) return { voicedMs: 0, db: null, pitch: null, pitchRange: null, pitchHz: null, pitchedRatio: 0 }
  const dbs = voiced.map((f) => f.db).sort((a, b) => a - b)
  let st = voiced.filter((f) => f.f0 > 0).map((f) => semitones(f.f0)).sort((a, b) => a - b)
  // Écarte les erreurs d'octave : tout ce qui s'éloigne d'une octave de la médiane.
  if (st.length >= 5) {
    const med = quantile(st, 0.5)
    st = st.filter((s) => Math.abs(s - med) <= 12)
  }
  const enough = st.length >= 4
  const pitch = enough ? quantile(st, 0.5) : null
  return {
    voicedMs: voiced.length * FRAME_MS,
    db: quantile(dbs, 0.5),
    pitch,
    pitchRange: enough ? quantile(st, 0.9) - quantile(st, 0.1) : null,
    pitchHz: pitch !== null ? 100 * Math.pow(2, pitch / 12) : null,
    pitchedRatio: st.length / voiced.length,
  }
}

/** Passages parlés continus : les trous plus courts que `maxGapMs` sont recollés. */
export function voicedRuns(frames: Frame[], maxGapMs = 300): Run[] {
  const runs: Run[] = []
  let cur: Run | null = null
  for (const f of frames) {
    if (!f.voiced) continue
    if (cur && f.t - cur.end <= maxGapMs + FRAME_MS) {
      cur.end = f.t + FRAME_MS
    } else {
      if (cur) runs.push(cur)
      cur = { start: f.t, end: f.t + FRAME_MS }
    }
  }
  if (cur) runs.push(cur)
  return runs
}

/** Silences entre deux passages parlés, d'au moins `minMs`. */
export function silences(frames: Frame[], minMs = 450): Run[] {
  const runs = voicedRuns(frames, minMs - 1)
  const out: Run[] = []
  for (let k = 1; k < runs.length; k++) out.push({ start: runs[k - 1].end, end: runs[k].start })
  return out
}

/** Longues tirades sans respirer : passages continus de plus de `minMs`. */
export function tunnels(frames: Frame[], minMs = 8000, breathMs = 300): Run[] {
  return voicedRuns(frames, breathMs).filter((r) => r.end - r.start >= minMs)
}

export function firstVoice(frames: Frame[], from: number, to: number, minRunMs = 120): number | null {
  const runs = voicedRuns(frames.filter((f) => f.t >= from && f.t <= to), 120)
  const run = runs.find((r) => r.end - r.start >= minRunMs)
  return run ? run.start : null
}

export function lastVoice(frames: Frame[], from: number, to: number): number | null {
  for (let k = frames.length - 1; k >= 0; k--) {
    const f = frames[k]
    if (f.t < from) break
    if (f.voiced && f.t <= to) return f.t + FRAME_MS
  }
  return null
}

export function voicedMsIn(frames: Frame[], from: number, to: number): number {
  let n = 0
  for (const f of frames) if (f.voiced && f.t >= from && f.t < to) n++
  return n * FRAME_MS
}
