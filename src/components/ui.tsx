import type { ReactNode } from 'react'

type IconName =
  | 'back' | 'mic' | 'stop' | 'play' | 'pause' | 'speaker' | 'flame' | 'gear' | 'chart'
  | 'book' | 'tongue' | 'bulb' | 'refresh' | 'check' | 'close' | 'arrow' | 'lock' | 'wave'
  | 'gauge' | 'mirror' | 'clap' | 'masks' | 'timer' | 'ban' | 'film'

const PATHS: Record<IconName, ReactNode> = {
  back: <path d="M15 5l-7 7 7 7" />,
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  mic: (
    <>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
    </>
  ),
  stop: <rect x="7" y="7" width="10" height="10" rx="2.5" fill="currentColor" stroke="none" />,
  play: <path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none" />,
  pause: (
    <>
      <rect x="7" y="5.5" width="3.5" height="13" rx="1" fill="currentColor" stroke="none" />
      <rect x="13.5" y="5.5" width="3.5" height="13" rx="1" fill="currentColor" stroke="none" />
    </>
  ),
  speaker: <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />,
  flame: <path d="M12 3c.5 3.5 4.5 5.5 4.5 10a4.5 4.5 0 0 1-9 0c0-2 1-3.5 2-4.5 0 1.5.7 2.5 1.7 2.8C10.5 9 11 6 12 3z" />,
  gear: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2.5v3M12 18.5v3M21.5 12h-3M5.5 12h-3M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1M18.7 18.7l-2.1-2.1M7.4 7.4L5.3 5.3" />
    </>
  ),
  chart: <path d="M4 19.5h16M7 16v-4M11.5 16V8M16 16v-6.5" />,
  book: <path d="M4 5.5c2.5-1 5.5-1 8 1 2.5-2 5.5-2 8-1v13c-2.5-1-5.5-1-8 1-2.5-2-5.5-2-8-1zM12 6.5v13" />,
  tongue: <path d="M4 9c2.5 2 5 2 8 0s5.5-2 8 0M4 15c2.5 2 5 2 8 0s5.5-2 8 0" />,
  bulb: <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z" />,
  refresh: <path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4.5v4h-4" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  lock: (
    <>
      <rect x="5.5" y="10.5" width="13" height="10" rx="2.5" />
      <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
    </>
  ),
  wave: <path d="M3 12h2M7 8v8M11 5v14M15 9v6M19 7v10M21 12h0" />,
  gauge: <path d="M4.5 17a8.5 8.5 0 1 1 15 0M12 14.5l4-5M12 14.5a1 1 0 1 0 0 .01" />,
  mirror: (
    <>
      <ellipse cx="12" cy="10" rx="6" ry="7.5" />
      <path d="M12 17.5V21M9 21h6M9.5 6.5a3.5 3.5 0 0 0-1.5 3" />
    </>
  ),
  clap: <path d="M4 10h16v9.5H4zM4 10l1.2-4.6L19 2.8l.9 3.6L4 10zM9 4.6l2 3.9M14 3.5l2 3.9" />,
  masks: <path d="M3.5 5c3 1.2 6 1.2 9 0v6a4.5 4.5 0 0 1-9 0zM6.5 9.5h.01M9.5 9.5h.01M6.5 12.5c1 .8 2 .8 3 0M14.5 8.5c2.4.6 4.3.3 6-.6v5.6a4.5 4.5 0 0 1-7.6 3.2M16.5 12h.01M19 11.6h.01M16.4 15.2c.8-.6 1.7-.7 2.6-.3" />,
  timer: (
    <>
      <circle cx="12" cy="13.5" r="7" />
      <path d="M12 13.5V10M10 3h4M18.5 6.5l1.2-1.2" />
    </>
  ),
  ban: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M6 6l12 12" />
    </>
  ),
  film: (
    <>
      <rect x="3.5" y="5" width="17" height="14" rx="2.5" />
      <path d="M3.5 9h17M3.5 15h17M8 5v4M12 5v4M16 5v4M8 15v4M12 15v4M16 15v4" />
    </>
  ),
}

export function Icon({ name, size = 22 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {PATHS[name]}
    </svg>
  )
}

export function TopBar({ title, onBack, right }: { title?: ReactNode; onBack?: () => void; right?: ReactNode }) {
  return (
    <header className="topbar">
      {onBack ? (
        <button className="icon-btn" onClick={onBack} aria-label="Retour">
          <Icon name="back" />
        </button>
      ) : (
        <span />
      )}
      <div className="topbar-title">{title}</div>
      <div className="topbar-right">{right}</div>
    </header>
  )
}

export function LevelDots({ level }: { level: number }) {
  return (
    <span className="level-dots" aria-label={`Niveau ${level} sur 3`}>
      {[1, 2, 3].map((k) => (
        <i key={k} className={k <= level ? 'on' : ''} />
      ))}
    </span>
  )
}

/** Anneau de progression (minuteur). */
export function Ring({ value, size = 120, stroke = 8, children, tone = 'pink' }: {
  value: number
  size?: number
  stroke?: number
  children?: ReactNode
  tone?: 'pink' | 'cyan' | 'gold'
}) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const v = Math.max(0, Math.min(1, value))
  return (
    <div className={`ring ring-${tone}`} style={{ width: size, height: size }}>
      <svg width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} className="ring-track" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          strokeWidth={stroke}
          className="ring-value"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - v)}
        />
      </svg>
      <div className="ring-inner">{children}</div>
    </div>
  )
}

export function RecordButton({ phase, count, level, onStart, onStop, disabled, label }: {
  phase: 'idle' | 'countdown' | 'recording' | 'processing'
  count: number
  level: number
  onStart: () => void
  onStop: () => void
  disabled?: boolean
  label?: string
}) {
  const recording = phase === 'recording'
  return (
    <div className="rec-wrap">
      <button
        className={`rec-btn ${recording ? 'is-rec' : ''} ${phase === 'countdown' ? 'is-count' : ''}`}
        onClick={recording ? onStop : phase === 'idle' ? onStart : undefined}
        disabled={disabled || phase === 'processing'}
        aria-label={recording ? 'Arrêter' : 'Commencer'}
        style={{ ['--lvl' as string]: level.toFixed(3) }}
      >
        <span className="rec-halo" />
        {phase === 'countdown' ? (
          <span className="rec-count">{count}</span>
        ) : phase === 'processing' ? (
          <span className="spinner" />
        ) : (
          <Icon name={recording ? 'stop' : 'mic'} size={34} />
        )}
      </button>
      <span className="rec-label">
        {phase === 'countdown' ? 'Prépare-toi…' : recording ? 'Touche pour arrêter' : phase === 'processing' ? 'Analyse…' : label ?? 'Touche pour commencer'}
      </span>
    </div>
  )
}

export function AudioReplay({ url }: { url: string }) {
  return (
    <div className="replay">
      <div className="replay-head">
        <Icon name="wave" />
        <span>Réécoute-toi</span>
      </div>
      <audio src={url} controls preload="auto" playsInline />
    </div>
  )
}

export function formatTime(sec: number): string {
  const s = Math.max(0, Math.round(sec))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export function pct(x: number): string {
  return `${Math.round(x * 100)} %`
}
