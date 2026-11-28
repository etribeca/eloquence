import { useEffect, useMemo, useState } from 'react'
import { align, type Alignment } from '../lib/align.ts'
import { speakingSeconds, xpForTwister } from '../lib/analysis.ts'
import { speak, speechSynthesisSupported } from '../lib/speech.ts'
import { recordSession, uid, type BadgeDef, type Progress } from '../lib/storage.ts'
import { expectedTokens, normalizeWords, parseText } from '../lib/text.ts'
import { useRecorder } from '../lib/useRecorder.ts'
import { TWISTERS } from '../data/twisters.ts'
import { Icon, LevelDots, RecordButton, TopBar, pct } from './ui.tsx'
import { Reward, TextView } from './shared.tsx'

interface Props {
  progress: Progress
  onProgress: (p: Progress) => void
  onBack: () => void
}

const TRIES = [
  { name: 'Lentement', tip: 'Exagère chaque consonne, comme au ralenti.' },
  { name: 'Naturellement', tip: 'Ton rythme normal, mais chaque syllabe bien posée.' },
  { name: 'Plus vite… si tu oses', tip: 'Accélère seulement si les mots restent nets.' },
]

interface Attempt {
  clarity: number
  seconds: number
  alignment: Alignment
}

function bestOf(p: Progress, id: string): number | null {
  const list = p.sessions.filter((s) => s.type === 'twister' && s.refId === id).map((s) => s.clarity ?? 0)
  return list.length ? Math.max(...list) : null
}

export function Twisters({ progress, onProgress, onBack }: Props) {
  const [current, setCurrent] = useState<string | null>(null)

  if (!current) {
    return (
      <div className="screen">
        <TopBar onBack={onBack} title="Virelangues" />
        <p className="intro center">
          Trois essais par phrase : lentement, normalement, puis plus vite. La clarté compte plus que la vitesse !
        </p>
        <div className="twister-grid">
          {TWISTERS.map((t) => {
            const best = bestOf(progress, t.id)
            return (
              <button key={t.id} className="twister-card" onClick={() => setCurrent(t.id)}>
                <span className="twister-text">{t.text}</span>
                <span className="twister-meta">
                  <LevelDots level={t.level} />
                  <span className="chip chip-small">son {t.sound}</span>
                  {best !== null && <span className={`best ${best >= 0.999 ? 'best-full' : ''}`}>{pct(best)}</span>}
                </span>
              </button>
            )
          })}
        </div>
      </div>
    )
  }

  return (
    <TwisterPlay
      key={current}
      id={current}
      progress={progress}
      onProgress={onProgress}
      onBack={() => setCurrent(null)}
      onNext={() => {
        const idx = TWISTERS.findIndex((t) => t.id === current)
        setCurrent(TWISTERS[(idx + 1) % TWISTERS.length].id)
      }}
    />
  )
}

function TwisterPlay({ id, progress, onProgress, onBack, onNext }: {
  id: string
  progress: Progress
  onProgress: (p: Progress) => void
  onBack: () => void
  onNext: () => void
}) {
  const tw = TWISTERS.find((t) => t.id === id)!
  const words = useMemo(() => parseText(tw.text), [tw])
  const expected = useMemo(() => expectedTokens(words), [words])
  const [attempts, setAttempts] = useState<Attempt[]>([])
  const [reward, setReward] = useState<{ xp: number; badges: BadgeDef[] } | null>(null)
  const rec = useRecorder({ audio: progress.settings.audioAnalysis, record: false, countdown: 2 })

  const live = useMemo(
    () => (rec.phase === 'recording' && rec.transcript ? align(words, expected, normalizeWords(rec.transcript)) : null),
    [rec.phase, rec.transcript, words, expected],
  )
  const done = attempts.length >= TRIES.length
  const step = TRIES[Math.min(attempts.length, TRIES.length - 1)]
  const last = attempts[attempts.length - 1]

  // Arrêt automatique quand le dernier mot est entendu.
  useEffect(() => {
    if (!live || live.position < words.length - 1) return
    const t = setTimeout(() => void handleStop(), 700)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live?.position])

  async function handleStop() {
    const out = await rec.stop()
    if (!out) return
    const a = align(words, expected, normalizeWords(out.transcript))
    // Un virelangue se juge sur la phrase entière.
    const full = { ...a, clarity: a.position >= 0 ? (a.clarity * a.wordsRead) / words.length : 0 }
    const next = [...attempts, { clarity: full.clarity, seconds: speakingSeconds(out.timing), alignment: full }]
    setAttempts(next)
    if (next.length === TRIES.length) finish(next)
  }

  function finish(list: Attempt[]) {
    const best = Math.max(...list.map((a) => a.clarity))
    const xp = list.reduce((sum, a) => sum + xpForTwister(a.clarity), 0)
    const { progress: p, newBadges } = recordSession(progress, {
      id: uid(),
      date: new Date().toISOString(),
      type: 'twister',
      refId: tw.id,
      title: tw.text,
      wpm: null,
      clarity: best,
      pauses: null,
      durationSec: Math.round(list.reduce((s, a) => s + a.seconds, 0)),
      xp,
    })
    onProgress(p)
    setReward({ xp, badges: newBadges })
  }

  const stars = (c: number) => (c >= 0.999 ? 3 : c >= 0.85 ? 2 : c >= 0.6 ? 1 : 0)

  return (
    <div className="screen twister">
      <TopBar
        onBack={() => {
          rec.cancel()
          onBack()
        }}
        title="Virelangue"
        right={<LevelDots level={tw.level} />}
      />
      <div className="tries">
        {TRIES.map((t, i) => {
          const a = attempts[i]
          return (
            <div key={i} className={`try ${i === attempts.length && !done ? 'try-now' : ''} ${a ? 'try-done' : ''}`}>
              <span className="try-num">{i + 1}</span>
              <span className="try-name">{t.name}</span>
              {a && (
                <span className="try-stars" aria-label={`${stars(a.clarity)} étoiles`}>
                  {[0, 1, 2].map((k) => (
                    <i key={k} className={k < stars(a.clarity) ? 'on' : ''}>★</i>
                  ))}
                </span>
              )}
            </div>
          )
        })}
      </div>

      <div className="twister-stage">
        <TextView
          words={words}
          size="xl"
          mode={rec.phase === 'recording' ? 'live' : last && rec.phase === 'idle' ? 'result' : 'preview'}
          position={live?.position ?? -1}
          status={last?.alignment.status}
        />
        {last && rec.phase === 'idle' && (
          <p className="twister-score">
            Essai {attempts.length} : <b>{pct(last.clarity)}</b> de clarté en {last.seconds.toFixed(1)} s
          </p>
        )}
        {speechSynthesisSupported() && rec.phase === 'idle' && (
          <button className="btn btn-small btn-ghost" onClick={() => speak(tw.text, 0.75)}>
            <Icon name="speaker" size={18} /> Écouter
          </button>
        )}
      </div>

      {reward ? (
        <section className="results">
          <Reward xp={reward.xp} totalXp={progress.xp} badges={reward.badges} />
          <div className="actions">
            <button className="btn btn-ghost" onClick={() => { setAttempts([]); setReward(null) }}>
              <Icon name="refresh" /> Rejouer
            </button>
            <button className="btn btn-primary" onClick={onNext}>
              Virelangue suivant <Icon name="arrow" />
            </button>
          </div>
        </section>
      ) : (
        <footer className="dock dock-center">
          <p className="dock-tip">
            <b>{step.name}.</b> {step.tip}
          </p>
          <RecordButton phase={rec.phase} count={rec.count} level={rec.level} onStart={rec.start} onStop={() => void handleStop()} disabled={done} />
        </footer>
      )}
      {rec.error && (
        <div className="toast" role="alert" onClick={() => rec.setError(null)}>
          {rec.error}
        </div>
      )}
    </div>
  )
}
