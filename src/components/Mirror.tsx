import { useEffect, useRef, useState, type ReactNode } from 'react'
import { analyzeMirror, dec, mirrorNotes, xpForMirror, type MirrorResult, type Note } from '../lib/games.ts'
import { recordSession, uid, type BadgeDef, type Progress } from '../lib/storage.ts'
import { useRecorder } from '../lib/useRecorder.ts'
import { TOPICS } from '../data/topics.ts'
import { MINUTE_TOPICS } from '../data/minute.ts'
import { Icon, RecordButton, Ring, TopBar, formatTime } from './ui.tsx'
import { Metric, Reward } from './shared.tsx'

interface Props {
  progress: Progress
  onProgress: (p: Progress) => void
  onBack: () => void
}

const MIN_SEC = 20
const GOAL_SEC = 90
const MAX_SEC = 180

const PROMPTS = [...TOPICS.map((t) => t.prompt), ...MINUTE_TOPICS.map((t) => `Parle-moi de : ${t.toLowerCase()}.`)]
const randomPrompt = (exclude?: string | null) => {
  const pool = PROMPTS.filter((p) => p !== exclude)
  return pool[Math.floor(Math.random() * pool.length)]
}

export function Mirror({ progress, onProgress, onBack }: Props) {
  const settings = progress.settings
  const [prompt, setPrompt] = useState<string | null>(() => randomPrompt())
  const [result, setResult] = useState<{ r: MirrorResult; audioUrl: string | null; xp: number; badges: BadgeDef[] } | null>(null)
  const rec = useRecorder({ audio: true, record: settings.keepRecording, raw: true })

  useEffect(() => {
    if (rec.phase === 'recording' && rec.elapsed >= MAX_SEC) void handleStop()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rec.elapsed, rec.phase])

  async function handleStop() {
    const out = await rec.stop()
    if (!out) return
    const r = analyzeMirror(out.transcript, out.samples, out.frames, out.timing)
    if (r.durationSec < MIN_SEC - 5 || (out.recognition && r.wordCount < 15)) {
      rec.setError(`Parle au moins ${MIN_SEC} secondes pour que le miroir ait de quoi analyser.`)
      return
    }
    const xp = xpForMirror(r)
    const extra = r.hasVoice && r.durationSec >= 60 && !r.tunnels.length ? ['mirror'] : []
    const { progress: next, newBadges } = recordSession(
      progress,
      {
        id: uid(),
        date: new Date().toISOString(),
        type: 'mirror',
        refId: 'mirror',
        title: prompt ?? 'Sujet libre',
        wpm: r.wpm,
        clarity: null,
        pauses: r.pauses.length,
        durationSec: Math.round(r.durationSec),
        fillers: r.fillerTotal,
        detail: r.hasVoice ? (r.tunnels.length ? `${r.tunnels.length} tunnel${r.tunnels.length > 1 ? 's' : ''}` : 'sans tunnel') : undefined,
        xp,
      },
      extra,
    )
    onProgress(next)
    setResult({ r, audioUrl: out.audioUrl, xp, badges: newBadges })
  }

  const header = (
    <TopBar
      onBack={() => {
        rec.cancel()
        onBack()
      }}
      title="Le Miroir"
    />
  )

  if (result) return <MirrorResults header={header} prompt={prompt} result={result} totalXp={progress.xp} onAgain={(fresh) => { if (fresh) setPrompt(randomPrompt(prompt)); setResult(null) }} />

  const t = rec.phase === 'recording' ? rec.elapsed : 0
  const busy = rec.phase !== 'idle'
  return (
    <div className="screen mirror">
      {header}
      {!busy && (
        <p className="intro center">
          Parle librement, une à deux minutes. Pas de guide, pas de jauge : le miroir t’écoute, puis te dit deux choses qui vont bien et une seule à travailler.
        </p>
      )}
      <div className="pitch-topic mirror-topic">
        <span className="chip">{prompt ? 'Sujet' : 'Sujet libre'}</span>
        <h2 className="topic-text">{prompt ?? 'Parle de ce que tu veux : ta journée, une série, une idée…'}</h2>
        {!busy && (
          <div className="actions">
            <button className="btn btn-ghost btn-small" onClick={() => setPrompt(randomPrompt(prompt))}>
              <Icon name="refresh" size={18} /> Autre sujet
            </button>
            {prompt && (
              <button className="btn btn-ghost btn-small" onClick={() => setPrompt(null)}>
                Sujet libre
              </button>
            )}
          </div>
        )}
      </div>
      <div className="talk-center">
        <Ring value={t / GOAL_SEC} size={150} tone={t >= GOAL_SEC ? 'gold' : 'cyan'}>
          <b>{formatTime(t)}</b>
          <small>{t < MIN_SEC ? `au moins 0:${MIN_SEC}` : t < GOAL_SEC ? 'objectif 1:30' : 'tu peux conclure'}</small>
        </Ring>
      </div>
      <footer className="dock dock-center">
        <RecordButton phase={rec.phase} count={rec.count} level={rec.level} onStart={rec.start} onStop={() => void handleStop()} label="Touche pour parler" />
      </footer>
      {rec.error && (
        <div className="toast" role="alert" onClick={() => rec.setError(null)}>
          {rec.error}
        </div>
      )}
    </div>
  )
}

function voiceLabel(range: number | null) {
  if (range === null) return '—'
  return range >= 7 ? 'vivante' : range >= 4 ? 'posée' : 'plate'
}

function MirrorResults({ header, prompt, result, totalXp, onAgain }: {
  header: ReactNode
  prompt: string | null
  result: { r: MirrorResult; audioUrl: string | null; xp: number; badges: BadgeDef[] }
  totalXp: number
  onAgain: (newTopic: boolean) => void
}) {
  const { r } = result
  const { strengths, focus } = mirrorNotes(r)
  const audio = useRef<HTMLAudioElement>(null)
  const [now, setNow] = useState<number | null>(null)

  const seek = (at: number) => {
    const a = audio.current
    if (!a) return
    a.currentTime = Math.max(0, at - 1)
    void a.play()
  }

  const NoteCard = ({ n, kind }: { n: Note; kind: 'plus' | 'focus' }) => (
    <li className={`mirror-note mirror-${kind}`}>
      <span className="mirror-kind">{kind === 'plus' ? 'Ce qui va bien' : 'À travailler'}</span>
      <strong>{n.title}</strong>
      <span>{n.text}</span>
      {n.at !== undefined && result.audioUrl && (
        <button className="btn btn-small btn-ghost" onClick={() => seek(n.at!)}>
          <Icon name="play" size={16} /> Écouter ce moment
        </button>
      )}
    </li>
  )

  return (
    <div className="screen mirror">
      {header}
      <section className="results">
        <h2 className="topic-text topic-small center">{prompt ?? 'Sujet libre'}</h2>
        <ul className="mirror-notes">
          {strengths.map((n, i) => <NoteCard key={i} n={n} kind="plus" />)}
          {focus ? (
            <NoteCard n={focus} kind="focus" />
          ) : (
            <li className="mirror-note mirror-focus">
              <span className="mirror-kind">À travailler</span>
              <strong>Rien qui coince</strong>
              <span>Prochain défi : la même chose sur un sujet qui te passionne. C’est là qu’on accélère sans s’en rendre compte.</span>
            </li>
          )}
        </ul>

        <div className="card">
          <div className="card-head">
            <h3>La frise de ton discours</h3>
            <div className="legend">
              <span className="lg lg-rate">débit</span>
              <span className="lg lg-band">zone agréable</span>
              {r.hasVoice && <span className="lg lg-voice">parole</span>}
              {r.tunnels.length > 0 && <span className="lg lg-tunnel">tunnel</span>}
              {r.fillerMarks.length > 0 && <span className="lg lg-tic">tic</span>}
            </div>
          </div>
          <Timeline r={r} now={now} onSeek={result.audioUrl ? seek : undefined} />
          {result.audioUrl ? (
            <>
              <p className="hint">Touche la frise pour réécouter ce passage.</p>
              <audio
                ref={audio}
                src={result.audioUrl}
                controls
                preload="auto"
                playsInline
                onTimeUpdate={(e) => setNow(e.currentTarget.currentTime)}
                onPause={() => setNow(null)}
              />
            </>
          ) : (
            <p className="hint">Active la réécoute dans les réglages pour pouvoir écouter chaque passage.</p>
          )}
        </div>

        <div className="metrics">
          <Metric label="Débit" value={r.wpm} unit=" mots/min" tone={r.wpm > 185 ? 'work' : r.wpm >= 115 && r.wpm <= 170 ? 'great' : 'good'} sub={`${r.wordCount} mots en ${formatTime(r.durationSec)}`} />
          {r.hasVoice && (
            <Metric label="Plus longue tirade" value={r.longestRun !== null ? `${Math.round(r.longestRun)} s` : '—'} tone={r.tunnels.length ? 'work' : 'great'} sub={`${r.pauses.length} pause${r.pauses.length > 1 ? 's' : ''}`} />
          )}
          <Metric label="Mots tics" value={r.fillerTotal} tone={r.fillerTotal === 0 ? 'great' : r.fillerTotal <= 3 ? 'good' : 'work'} sub={r.fillers[0] ? `surtout « ${r.fillers[0].word} »` : 'aucun'} />
          <Metric label="Voix" value={voiceLabel(r.pitchRange)} tone={r.pitchRange === null ? 'neutral' : r.pitchRange >= 7 ? 'great' : r.pitchRange >= 4 ? 'good' : 'work'} sub={r.pitchRange !== null ? `${dec(r.pitchRange)} demi-tons d’écart` : undefined} />
        </div>

        {(r.overused.length > 0 || r.fillers.length > 0) && (
          <div className="card">
            <h3>Les mots qui reviennent</h3>
            <div className="word-chips">
              {r.fillers.map((f) => (
                <span key={'f' + f.word} className="chip chip-tic">« {f.word} » ×{f.count}</span>
              ))}
              {r.overused.map((o) => (
                <span key={'o' + o.word} className="chip">{o.word} ×{o.count}</span>
              ))}
            </div>
            <p className="hint">« euh » est souvent effacé par la dictée : écoute-toi pour les repérer.</p>
          </div>
        )}

        <Reward xp={result.xp} totalXp={totalXp} badges={result.badges} />
        <div className="actions">
          <button className="btn btn-ghost" onClick={() => onAgain(false)}>
            <Icon name="refresh" /> Même sujet
          </button>
          <button className="btn btn-primary" onClick={() => onAgain(true)}>
            Nouveau sujet <Icon name="arrow" />
          </button>
        </div>
      </section>
    </div>
  )
}

/** Frise : débit au fil du temps, passages parlés, tunnels et mots tics. */
function Timeline({ r, now, onSeek }: { r: MirrorResult; now: number | null; onSeek?: (t: number) => void }) {
  const wrap = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(600)
  useEffect(() => {
    const el = wrap.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(260, e.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const end = Math.max(
    5,
    r.curve[r.curve.length - 1]?.t ?? 0,
    r.runs[r.runs.length - 1]?.end ?? 0,
    r.durationSec,
  )
  const pad = { l: 36, r: 10, t: 10 }
  const chartH = 110
  const stripY = pad.t + chartH + 14
  const stripH = 22
  const h = stripY + stripH + 24
  const iw = width - pad.l - pad.r
  const x = (t: number) => pad.l + (Math.max(0, Math.min(end, t)) / end) * iw
  const [lo, hi] = [60, 260]
  const y = (v: number) => pad.t + chartH - ((Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)) * chartH
  const path = r.curve.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p.wpm).toFixed(1)}`).join(' ')
  const every = end <= 40 ? 10 : end <= 100 ? 20 : 30
  const ticks = Array.from({ length: Math.floor(end / every) + 1 }, (_, k) => k * every)

  const pick = (clientX: number) => {
    if (!onSeek || !wrap.current) return
    const rect = wrap.current.getBoundingClientRect()
    const t = ((clientX - rect.left - pad.l) / iw) * end
    onSeek(Math.max(0, Math.min(end, t)))
  }

  return (
    <div className="chart timeline" ref={wrap} onPointerDown={(e) => pick(e.clientX)}>
      <svg width={width} height={h} role="img" aria-label="Frise du débit et des pauses">
        <rect x={pad.l} width={iw} y={y(170)} height={y(115) - y(170)} className="chart-band" rx="4" />
        {[100, 150, 200, 250].map((v) => (
          <g key={v}>
            <line x1={pad.l} x2={width - pad.r} y1={y(v)} y2={y(v)} className="chart-grid" />
            <text x={pad.l - 6} y={y(v) + 4} className="chart-tick" textAnchor="end">{v}</text>
          </g>
        ))}
        {path && <path d={path} className="chart-line" />}
        <rect x={pad.l} y={stripY} width={iw} height={stripH} rx="6" className="tl-strip" />
        {r.runs.map((run, i) => (
          <rect key={'r' + i} x={x(run.start)} y={stripY} width={Math.max(1.5, x(run.end) - x(run.start))} height={stripH} className="tl-run" />
        ))}
        {r.tunnels.map((run, i) => (
          <rect key={'t' + i} x={x(run.start)} y={stripY - 3} width={Math.max(2, x(run.end) - x(run.start))} height={stripH + 6} rx="4" className="tl-tunnel" />
        ))}
        {r.fillerMarks.map((t, i) => (
          <path key={'f' + i} d={`M${x(t) - 4},${stripY - 9} L${x(t) + 4},${stripY - 9} L${x(t)},${stripY - 3} Z`} className="tl-tic" />
        ))}
        {ticks.map((t) => (
          <text key={'x' + t} x={x(t)} y={h - 6} className="chart-tick" textAnchor={t === 0 ? 'start' : 'middle'}>
            {formatTime(t)}
          </text>
        ))}
        {now !== null && <line x1={x(now)} x2={x(now)} y1={pad.t} y2={stripY + stripH} className="tl-now" />}
      </svg>
    </div>
  )
}
