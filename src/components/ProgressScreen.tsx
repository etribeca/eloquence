import { useEffect, useRef, useState } from 'react'
import { BADGES, streak, type Progress, type SessionRecord } from '../lib/storage.ts'
import { TopBar, formatTime } from './ui.tsx'

interface Point {
  label: string
  value: number
  title: string
}

/** Courbe simple, une seule série, avec zone cible et info-bulle au toucher. */
function LineChart({ points, domain, band, unit, format }: {
  points: Point[]
  domain: [number, number]
  band?: [number, number]
  unit: string
  format: (v: number) => string
}) {
  const wrap = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(600)
  const [active, setActive] = useState<number | null>(null)
  useEffect(() => {
    const el = wrap.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(260, e.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const h = 200
  const pad = { l: 40, r: 14, t: 14, b: 26 }
  const iw = width - pad.l - pad.r
  const ih = h - pad.t - pad.b
  const [lo, hi] = domain
  const x = (i: number) => pad.l + (points.length === 1 ? iw / 2 : (i / (points.length - 1)) * iw)
  const y = (v: number) => pad.t + ih - ((Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)) * ih
  const ticks = [lo, lo + (hi - lo) / 2, hi]
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ')

  const pick = (clientX: number) => {
    const rect = wrap.current!.getBoundingClientRect()
    const rel = clientX - rect.left - pad.l
    const i = points.length === 1 ? 0 : Math.round((rel / iw) * (points.length - 1))
    setActive(Math.max(0, Math.min(points.length - 1, i)))
  }

  const a = active !== null ? points[active] : null
  return (
    <div
      className="chart"
      ref={wrap}
      onPointerDown={(e) => pick(e.clientX)}
      onPointerMove={(e) => pick(e.clientX)}
      onPointerLeave={() => setActive(null)}
    >
      <svg width={width} height={h} role="img" aria-label={`Évolution, ${points.length} séances`}>
        {band && (
          <rect x={pad.l} width={iw} y={y(band[1])} height={y(band[0]) - y(band[1])} className="chart-band" rx="4" />
        )}
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={width - pad.r} y1={y(t)} y2={y(t)} className="chart-grid" />
            <text x={pad.l - 8} y={y(t) + 4} className="chart-tick" textAnchor="end">
              {format(t)}
            </text>
          </g>
        ))}
        <path d={path} className="chart-line" />
        {points.map((p, i) => (
          <circle key={i} cx={x(i)} cy={y(p.value)} r={active === i ? 6 : 4} className="chart-dot" />
        ))}
        {a && active !== null && <line x1={x(active)} x2={x(active)} y1={pad.t} y2={pad.t + ih} className="chart-cross" />}
        <text x={pad.l} y={h - 6} className="chart-tick">
          plus ancienne
        </text>
        <text x={width - pad.r} y={h - 6} className="chart-tick" textAnchor="end">
          plus récente
        </text>
      </svg>
      {a && active !== null && (
        <div className="chart-tip" style={{ left: Math.min(width - 170, Math.max(0, x(active) - 80)), top: 0 }}>
          <b>
            {format(a.value)} {unit}
          </b>
          <span>{a.title}</span>
          <small>{a.label}</small>
        </div>
      )}
    </div>
  )
}

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
const TYPE_LABEL: Record<SessionRecord['type'], string> = {
  reading: 'Lecture',
  twister: 'Virelangue',
  pitch: 'Pitch',
  vario: 'Vario',
  mirror: 'Miroir',
  dub: 'Doublage',
  minute: 'Minute',
  taboo: 'Mot interdit',
  trailer: 'Bande-annonce',
  emotions: 'Émotions',
}

export function ProgressScreen({ progress, onBack }: { progress: Progress; onBack: () => void }) {
  const readings = progress.sessions.filter((s) => s.type === 'reading').slice(-20)
  const target = progress.settings.targetWpm
  const recent = readings.slice(-5)
  const avgWpm = recent.length ? Math.round(recent.reduce((a, s) => a + (s.wpm ?? 0), 0) / recent.length) : null
  const clarities = progress.sessions.filter((s) => s.type === 'reading' && s.clarity !== null)
  const bestClarity = clarities.length ? Math.max(...clarities.map((s) => s.clarity!)) : null
  const totalSec = progress.sessions.reduce((a, s) => a + s.durationSec, 0)

  const wpmPoints = readings.filter((s) => s.wpm !== null).map((s) => ({ label: fmtDate(s.date), value: s.wpm!, title: s.title }))
  const clarityPoints = readings.filter((s) => s.clarity !== null).map((s) => ({ label: fmtDate(s.date), value: s.clarity! * 100, title: s.title }))
  const maxWpm = Math.max(220, ...wpmPoints.map((p) => p.value))

  return (
    <div className="screen progress">
      <TopBar onBack={onBack} title="Ma progression" />
      <div className="metrics">
        <div className="metric"><span className="metric-label">Séances</span><span className="metric-value">{progress.sessions.length}</span><span className="metric-sub">{formatTime(totalSec)} de parole</span></div>
        <div className="metric"><span className="metric-label">Série</span><span className="metric-value">{streak(progress.sessions)}<small> j</small></span></div>
        <div className="metric"><span className="metric-label">Débit récent</span><span className="metric-value">{avgWpm ?? '—'}<small> mots/min</small></span><span className="metric-sub">cible {target}</span></div>
        <div className="metric"><span className="metric-label">Meilleure clarté</span><span className="metric-value">{bestClarity !== null ? Math.round(bestClarity * 100) : '—'}<small> %</small></span></div>
      </div>

      {wpmPoints.length >= 2 ? (
        <>
          <div className="card">
            <div className="card-head">
              <h3>Débit en lecture</h3>
              <span className="legend"><span className="lg lg-band">zone idéale</span></span>
            </div>
            <LineChart points={wpmPoints} domain={[60, Math.ceil(maxWpm / 20) * 20]} band={[target - 20, target + 18]} unit="mots/min" format={(v) => String(Math.round(v))} />
          </div>
          {clarityPoints.length >= 2 && (
            <div className="card">
              <div className="card-head">
                <h3>Clarté en lecture</h3>
              </div>
              <LineChart points={clarityPoints} domain={[40, 100]} band={[90, 100]} unit="%" format={(v) => `${Math.round(v)}`} />
            </div>
          )}
        </>
      ) : (
        <div className="card empty">
          <p>Lis au moins deux textes pour voir ta courbe de débit apparaître ici.</p>
        </div>
      )}

      <div className="card">
        <div className="card-head">
          <h3>Badges</h3>
          <span className="hint">{Object.keys(progress.badges).length}/{BADGES.length}</span>
        </div>
        <div className="badges">
          {BADGES.map((b) => {
            const got = progress.badges[b.id]
            return (
              <div key={b.id} className={`badge ${got ? 'badge-got' : 'badge-locked'}`}>
                <span className="badge-glyph">{b.glyph}</span>
                <span className="badge-name">{b.name}</span>
                <span className="badge-hint">{got ? `obtenu le ${fmtDate(got)}` : b.hint}</span>
              </div>
            )
          })}
        </div>
      </div>

      {progress.sessions.length > 0 && (
        <div className="card">
          <div className="card-head">
            <h3>Dernières séances</h3>
          </div>
          <table className="history">
            <thead>
              <tr><th>Date</th><th>Exercice</th><th>Débit</th><th>Résultat</th><th>XP</th></tr>
            </thead>
            <tbody>
              {[...progress.sessions].reverse().slice(0, 15).map((s) => (
                <tr key={s.id}>
                  <td>{fmtDate(s.date)}</td>
                  <td><span className="history-type">{TYPE_LABEL[s.type]}</span> {s.title}</td>
                  <td>{s.wpm ?? '—'}</td>
                  <td>{s.detail ?? (s.clarity !== null ? `${Math.round(s.clarity * 100)} %` : s.ideas ? `${s.ideas.said}/${s.ideas.total} idées` : '—')}</td>
                  <td>+{s.xp}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
