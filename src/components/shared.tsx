import { useEffect, useMemo, useRef } from 'react'
import type { WordStatus } from '../lib/align.ts'
import type { Feedback } from '../lib/analysis.ts'
import { rankFor, type BadgeDef } from '../lib/storage.ts'
import type { Word } from '../lib/text.ts'
import { speak } from '../lib/speech.ts'

// --- Guide lumineux : à quel moment chaque mot devrait être lu. ---

export function pacerSchedule(words: Word[], wpm: number): number[] {
  const total = (words.length * 60) / wpm
  const pauseTotal = words.reduce((a, w) => a + w.pauseAfter, 0)
  const budget = Math.max(total - pauseTotal, words.length * 0.2)
  const weights = words.map((w) => 0.55 + 0.065 * w.display.replace(/[^\p{L}]/gu, '').length)
  const sumW = weights.reduce((a, b) => a + b, 0)
  const times: number[] = []
  let t = 0
  words.forEach((w, i) => {
    times.push(t)
    t += (budget * weights[i]) / sumW + w.pauseAfter
  })
  times.push(t)
  return times
}

export function pacerIndexAt(schedule: number[], t: number): number {
  let lo = 0
  let hi = schedule.length - 2
  if (t < 0) return -1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (schedule[mid] <= t) lo = mid
    else hi = mid - 1
  }
  return lo
}

// --- Affichage du texte ---

export function TextView({ words, mode, position = -1, pacer = -1, status, size = 'lg' }: {
  words: Word[]
  mode: 'preview' | 'live' | 'result'
  position?: number
  pacer?: number
  status?: WordStatus[]
  size?: 'lg' | 'xl'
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
        const tappable = mode === 'result' && status && (status[i] === 'missed' || status[i] === 'approx')
        return (
          <span key={i}>
            <span
              data-i={i}
              className={cls}
              onClick={tappable ? () => speak(w.display.replace(/[«»“”—–]/g, ''), 0.8) : undefined}
              role={tappable ? 'button' : undefined}
            >
              {w.display}
            </span>
            {w.breathAfter && <span className="breath" aria-label="souffle" />}{' '}
          </span>
        )
      })}
    </div>
  )
}

// --- Jauge de vitesse ---

export function SpeedMeter({ wpm, target }: { wpm: number | null; target: number }) {
  const min = 60
  const max = 260
  const x = (v: number) => ((Math.max(min, Math.min(max, v)) - min) / (max - min)) * 100
  const zoneA = x(target - 20)
  const zoneB = x(target + 18)
  const state = wpm === null ? 'wait' : wpm > target + 18 ? 'fast' : wpm < target - 20 ? 'slow' : 'ok'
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
        <span>zone idéale</span>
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
