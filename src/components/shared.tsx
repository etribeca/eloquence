import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import type { WordStatus } from '../lib/align.ts'
import type { Feedback } from '../lib/analysis.ts'
import { rankFor, type BadgeDef } from '../lib/storage.ts'
import type { Word } from '../lib/text.ts'
import { speak } from '../lib/speech.ts'

export { pacerIndexAt, pacerSchedule } from '../lib/pacer.ts'

// --- Affichage du texte ---

export function TextView({ words, mode, position = -1, pacer = -1, status, size = 'lg', before, after, wordClass }: {
  words: Word[]
  mode: 'preview' | 'live' | 'result'
  position?: number
  pacer?: number
  status?: WordStatus[]
  size?: 'lg' | 'xl'
  /** Repères affichés avant / après certains mots (vitesses, pauses…). */
  before?: Record<number, ReactNode>
  after?: Record<number, ReactNode>
  wordClass?: (i: number) => string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const focus = Math.max(position, pacer)
  const lastLine = useRef(-1)

  // Garde la ligne en cours bien visible pendant la lecture.
  useEffect(() => {
    if (mode !== 'live' || focus < 0 || !ref.current) return
    const el = ref.current.querySelector<HTMLElement>(`[data-i="${focus}"]`)
    if (!el) return
    const top = el.offsetTop
    if (top !== lastLine.current) {
      lastLine.current = top
      el.scrollIntoView({ block: 'center', behavior: 'smooth' })
    }
  }, [focus, mode])

  return (
    <div ref={ref} className={`textview textview-${size} tv-${mode}`}>
      {words.map((w, i) => {
        let cls = 'w'
        if (mode === 'live') {
          if (i <= position) cls += ' w-read'
          if (i === pacer) cls += ' w-pacer'
          else if (i < pacer && i > position) cls += ' w-behind'
        } else if (mode === 'result' && status) {
          cls += ' w-' + status[i]
        }
        if (!w.scored) cls += ' w-name'
        if (wordClass) cls += ' ' + wordClass(i)
        const tappable = mode === 'result' && status && (status[i] === 'missed' || status[i] === 'approx')
        return (
          <span key={i}>
            {before?.[i]}
            <span
              data-i={i}
              className={cls}
              onClick={tappable ? () => speak(w.display.replace(/[«»“”—–]/g, ''), 0.8) : undefined}
              role={tappable ? 'button' : undefined}
            >
              {w.display}
            </span>
            {w.breathAfter && <span className="breath" aria-label="souffle" />}
            {after?.[i]}{' '}
          </span>
        )
      })}
    </div>
  )
}

// --- Jauge de vitesse ---

export function SpeedMeter({ wpm, target, zone }: { wpm: number | null; target: number; zone?: [number, number] }) {
  const min = 60
  const max = 260
  const x = (v: number) => ((Math.max(min, Math.min(max, v)) - min) / (max - min)) * 100
  const [lo, hi] = zone ?? [target - 20, target + 18]
  const zoneA = x(lo)
  const zoneB = x(hi)
  const state = wpm === null ? 'wait' : wpm > hi ? 'fast' : wpm < lo ? 'slow' : 'ok'
  const label =
    state === 'wait' ? 'J’écoute…' : state === 'fast' ? 'Ralentis' : state === 'slow' ? 'Tu peux accélérer' : 'Parfait'
  return (
    <div className={`speed speed-${state}`}>
      <div className="speed-row">
        <span className="speed-label">{label}</span>
        <span className="speed-val">{wpm === null ? '—' : wpm}<small> mots/min</small></span>
      </div>
      <div className="speed-track">
        <div className="speed-zone" style={{ left: `${zoneA}%`, width: `${zoneB - zoneA}%` }} />
        {wpm !== null && <div className="speed-needle" style={{ left: `${x(wpm)}%` }} />}
      </div>
      <div className="speed-ends">
        <span>tortue</span>
        <span>{zone ? 'zone visée' : 'zone idéale'}</span>
        <span>fusée</span>
      </div>
    </div>
  )
}

// --- Résultats ---

export function Metric({ label, value, unit, sub, tone }: {
  label: string
  value: string | number
  unit?: string
  sub?: string
  tone?: 'great' | 'good' | 'work' | 'neutral'
}) {
  return (
    <div className={`metric metric-${tone ?? 'neutral'}`}>
      <span className="metric-label">{label}</span>
      <span className="metric-value">
        {value}
        {unit && <small>{unit}</small>}
      </span>
      {sub && <span className="metric-sub">{sub}</span>}
    </div>
  )
}

export function FeedbackList({ items }: { items: Feedback[] }) {
  return (
    <ul className="feedback">
      {items.map((f, i) => (
        <li key={i} className={`fb fb-${f.tone}`}>
          <strong>{f.title}</strong>
          <span>{f.text}</span>
        </li>
      ))}
    </ul>
  )
}

export function Reward({ xp, totalXp, badges }: { xp: number; totalXp: number; badges: BadgeDef[] }) {
  const before = useMemo(() => rankFor(totalXp - xp - badges.length * 25), [totalXp, xp, badges.length])
  const after = rankFor(totalXp)
  const levelUp = after.level > before.level
  return (
    <div className="reward">
      <div className="reward-xp">
        <span className="reward-plus">+{xp + badges.length * 25}</span>
        <span className="reward-unit">XP</span>
      </div>
      <div className="reward-rank">
        <span>{levelUp ? `Nouveau rang : ${after.name} !` : after.name}</span>
        <div className="bar">
          <i style={{ width: `${after.progress * 100}%` }} />
        </div>
        {after.next && <small>{after.toNext} XP avant « {after.next} »</small>}
      </div>
      {badges.length > 0 && (
        <div className="reward-badges">
          {badges.map((b) => (
            <div key={b.id} className="badge badge-new">
              <span className="badge-glyph">{b.glyph}</span>
              <span className="badge-name">{b.name}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// --- Étoiles ---

export function Stars({ n, max = 3, size = 'md' }: { n: number; max?: number; size?: 'md' | 'lg' }) {
  return (
    <span className={`stars stars-${size}`} aria-label={`${n} étoile${n > 1 ? 's' : ''} sur ${max}`}>
      {Array.from({ length: max }, (_, k) => (
        <i key={k} className={k < n ? 'on' : ''}>★</i>
      ))}
    </span>
  )
}

/** Petit bip (ou buzz) joué par Web Audio, sans fichier son. */
let beepCtx: AudioContext | null = null
export function primeBeep() {
  if (beepCtx) return
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (Ctor) beepCtx = new Ctor()
  void beepCtx?.resume()
}
export function beep(kind: 'buzz' | 'ding' = 'ding') {
  const ctx = beepCtx
  if (!ctx) return
  const o = ctx.createOscillator()
  const g = ctx.createGain()
  o.type = kind === 'buzz' ? 'square' : 'sine'
  o.frequency.value = kind === 'buzz' ? 150 : 880
  const t = ctx.currentTime
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(kind === 'buzz' ? 0.12 : 0.15, t + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, t + (kind === 'buzz' ? 0.35 : 0.25))
  o.connect(g).connect(ctx.destination)
  o.start(t)
  o.stop(t + 0.4)
}
