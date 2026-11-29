import { useEffect, useMemo, useRef, useState } from 'react'
import { countFillers, speakingSeconds } from '../lib/analysis.ts'
import { HESITATION_MS, MINUTE_SEC, minuteStars, repeatedWords, SPRINT_WPM, xpForMinute } from '../lib/games.ts'
import { recordSession, uid, type BadgeDef, type Progress } from '../lib/storage.ts'
import { normalizeWords } from '../lib/text.ts'
import { useRecorder } from '../lib/useRecorder.ts'
import { MINUTE_TOPICS } from '../data/minute.ts'
import { AudioReplay, Icon, RecordButton, Ring, TopBar } from './ui.tsx'
import { Reward, Stars, beep, primeBeep } from './shared.tsx'

interface Props {
  progress: Progress
  onProgress: (p: Progress) => void
  onBack: () => void
}

interface Fault {
  kind: 'hesitation' | 'repeat' | 'tic' | 'sprint'
  label: string
  at: number
}

const KIND: Record<Fault['kind'], string> = {
  hesitation: 'Hésitation',
  repeat: 'Répétition',
  tic: 'Mot tic',
  sprint: 'Sprint',
}

const randomTopic = (exclude?: string) => {
  const pool = MINUTE_TOPICS.filter((t) => t !== exclude)
  return pool[Math.floor(Math.random() * pool.length)]
}

export function Minute({ progress, onProgress, onBack }: Props) {
  const [topic, setTopic] = useState(() => randomTopic())
  const [faults, setFaults] = useState<Fault[]>([])
  const [result, setResult] = useState<{ seconds: number; wpm: number; faults: Fault[]; audioUrl: string | null; xp: number; badges: BadgeDef[] } | null>(null)
  const rec = useRecorder({ audio: true, record: progress.settings.keepRecording })
  const recording = rec.phase === 'recording'

  const flagged = useRef(new Set<string>())
  const tics = useRef(0)
  const inSilence = useRef(false)
  const lastChange = useRef(0)
  const faultsRef = useRef<Fault[]>([])

  const add = (f: Fault) => {
    faultsRef.current = [...faultsRef.current, f]
    setFaults(faultsRef.current)
    beep('buzz')
  }

  useEffect(() => {
    if (rec.phase === 'countdown') {
      flagged.current = new Set()
      tics.current = 0
      inSilence.current = false
      faultsRef.current = []
      setFaults([])
    }
  }, [rec.phase])

  const heard = useMemo(() => normalizeWords(rec.transcript), [rec.transcript])

  // Répétitions et mots tics, au fil de la dictée.
  useEffect(() => {
    if (!recording) return
    lastChange.current = performance.now()
    for (const w of repeatedWords(heard, 3, [topic])) {
      if (flagged.current.has(w)) continue
      flagged.current.add(w)
      add({ kind: 'repeat', label: `« ${w} » ×3`, at: rec.elapsed })
    }
    const fillers = countFillers(rec.transcript)
    const n = fillers.reduce((a, f) => a + f.count, 0)
    if (n > tics.current) {
      tics.current = n
      add({ kind: 'tic', label: `« ${fillers[0]?.word ?? 'tic'} »`, at: rec.elapsed })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [heard])

  // Hésitations : un silence de plus de 3 secondes, une fois lancée.
  const silenceMs = recording ? rec.silence() ?? (rec.transcript ? performance.now() - lastChange.current - 600 : 0) : 0
  const limit = rec.silence() === null ? HESITATION_MS + 500 : HESITATION_MS
  useEffect(() => {
    if (!recording) return
    if (silenceMs >= limit && !inSilence.current) {
      inSilence.current = true
      add({ kind: 'hesitation', label: `silence à ${Math.round(rec.elapsed)} s`, at: rec.elapsed })
    } else if (silenceMs < 400) inSilence.current = false
    if (rec.elapsed >= MINUTE_SEC) void handleStop()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rec.elapsed])

  async function handleStop() {
    const out = await rec.stop()
    if (!out) return
    const words = normalizeWords(out.transcript).length
    if (out.recognition && words < 5) {
      rec.setError('Je n’ai presque rien entendu. Rapproche-toi du micro et réessaie.')
      return
    }
    const seconds = Math.min(MINUTE_SEC, (out.timing.stoppedAt - out.timing.startedAt) / 1000)
    const wpm = Math.round(words / (speakingSeconds(out.timing) / 60))
    const list = [...faultsRef.current]
    if (wpm > SPRINT_WPM) list.push({ kind: 'sprint', label: `${wpm} mots/min`, at: seconds })
    const xp = xpForMinute(seconds, list.length)
    const full = seconds >= MINUTE_SEC - 0.5
    const stars = full ? minuteStars(list.length) : 0
    const { progress: next, newBadges } = recordSession(
      progress,
      {
        id: uid(),
        date: new Date().toISOString(),
        type: 'minute',
        refId: topic,
        title: topic,
        wpm,
        clarity: null,
        pauses: null,
        durationSec: Math.round(seconds),
        fillers: tics.current,
        detail: full ? `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}` : `${Math.round(seconds)} s`,
        xp,
      },
      full && list.length === 0 ? ['minute'] : [],
    )
    onProgress(next)
    setResult({ seconds, wpm, faults: list, audioUrl: out.audioUrl, xp, badges: newBadges })
  }

  const header = (
    <TopBar
      onBack={() => {
        rec.cancel()
        onBack()
      }}
      title="Une minute chrono"
    />
  )

  if (result) {
    const full = result.seconds >= MINUTE_SEC - 0.5
    const stars = full ? minuteStars(result.faults.length) : 0
    return (
      <div className="screen minute">
        {header}
        <section className="results">
          <div className="minute-score">
            <h2 className="topic-text topic-small">{topic}</h2>
            <Stars n={stars} size="lg" />
            <p className="minute-verdict">
              {!full
                ? `Tu as tenu ${Math.round(result.seconds)} secondes. Va jusqu’au bout la prochaine fois !`
                : result.faults.length === 0
                  ? 'Une minute parfaite : sans blanc, sans répétition, sans sprint.'
                  : `Une minute tenue, avec ${result.faults.length} faute${result.faults.length > 1 ? 's' : ''}.`}
            </p>
          </div>
          {result.faults.length > 0 && (
            <ul className="fault-list">
              {result.faults.map((f, i) => (
                <li key={i} className={`fault fault-${f.kind}`}>
                  <b>{KIND[f.kind]}</b> {f.label}
                </li>
              ))}
            </ul>
          )}
          <div className="tip">
            <span className="tip-label">Le truc</span>
            <p>
              {result.faults.some((f) => f.kind === 'hesitation')
                ? 'Quand tu sèches, décris ce que tu vois ou ce que tu ressens : ça relance toujours.'
                : result.faults.some((f) => f.kind === 'repeat')
                  ? 'Pour ne pas te répéter, change d’angle : un souvenir, puis un avis, puis une question.'
                  : result.faults.some((f) => f.kind === 'sprint')
                    ? 'Tu as tout dit très vite. Une minute, c’est long : prends le temps de développer.'
                    : 'Essaie un sujet plus dur, ou vise la même chose avec un débit encore plus posé.'}
            </p>
          </div>
          <Reward xp={result.xp} totalXp={progress.xp} badges={result.badges} />
          {result.audioUrl && <AudioReplay url={result.audioUrl} />}
          <div className="actions">
            <button className="btn btn-ghost" onClick={() => setResult(null)}>
              <Icon name="refresh" /> Même sujet
            </button>
            <button className="btn btn-primary" onClick={() => { setTopic(randomTopic(topic)); setResult(null) }}>
              Nouveau sujet <Icon name="arrow" />
            </button>
          </div>
        </section>
      </div>
    )
  }

  const left = recording ? Math.max(0, MINUTE_SEC - rec.elapsed) : MINUTE_SEC
  const warn = recording && silenceMs > 1200
  return (
    <div className="screen minute">
      {header}
      <div className="pitch-topic minute-topic">
        <span className="chip">Ton sujet</span>
        <h2 className="topic-text">{topic}</h2>
        {rec.phase === 'idle' && (
          <button className="btn btn-ghost btn-small" onClick={() => setTopic(randomTopic(topic))}>
            <Icon name="refresh" size={18} /> Autre sujet
          </button>
        )}
      </div>
      {rec.phase === 'idle' && (
        <ol className="method">
          <li><b>Ne t’arrête pas</b> : plus de 3 secondes de silence, c’est une hésitation.</li>
          <li><b>Ne te répète pas</b> : le même mot trois fois, c’est une répétition (sauf ceux du sujet).</li>
          <li><b>Ne sprinte pas</b> : au-delà de {SPRINT_WPM} mots par minute, ça ne compte plus.</li>
        </ol>
      )}
      <div className="talk-center">
        <Ring value={left / MINUTE_SEC} size={170} tone={left < 10 ? 'gold' : 'pink'}>
          <b>{Math.ceil(left)}</b>
          <small>secondes</small>
        </Ring>
      </div>
      {recording && (
        <div className={`silence-meter ${warn ? 'is-warn' : ''}`} aria-hidden={!warn}>
          <span>Continue…</span>
          <i style={{ width: `${Math.min(1, silenceMs / limit) * 100}%` }} />
        </div>
      )}
      {faults.length > 0 && (
        <ul className="fault-list">
          {faults.map((f, i) => (
            <li key={i} className={`fault fault-${f.kind}`}>
              <b>{KIND[f.kind]}</b> {f.label}
            </li>
          ))}
        </ul>
      )}
      <footer className="dock dock-center">
        <RecordButton
          phase={rec.phase}
          count={rec.count}
          level={rec.level}
          onStart={() => {
            primeBeep()
            rec.start()
          }}
          onStop={() => void handleStop()}
          label="Touche, et c’est parti"
        />
      </footer>
      {rec.error && (
        <div className="toast" role="alert" onClick={() => rec.setError(null)}>
          {rec.error}
        </div>
      )}
    </div>
  )
}
