import { useEffect, useMemo, useRef, useState } from 'react'
import { align } from '../lib/align.ts'
import {
  analyzeReading, clarityFeedback, pauseFeedback, speedFeedback, xpForReading, type ReadingResult,
} from '../lib/analysis.ts'
import { speak, speechSynthesisSupported, stopSpeaking } from '../lib/speech.ts'
import { recordSession, uid, type BadgeDef, type Progress } from '../lib/storage.ts'
import { expectedTokens, normalizeWords, parseText } from '../lib/text.ts'
import { useRecorder } from '../lib/useRecorder.ts'
import { textById, UNIVERSES } from '../data/texts.ts'
import { AudioReplay, Icon, LevelDots, RecordButton, TopBar, formatTime, pct } from './ui.tsx'
import { FeedbackList, Metric, Reward, SpeedMeter, TextView, pacerIndexAt, pacerSchedule } from './shared.tsx'

interface Props {
  textId: string
  progress: Progress
  onProgress: (p: Progress) => void
  onBack: () => void
  onNext: (id: string) => void
  nextId: string | null
}

export function Reading({ textId, progress, onProgress, onBack, onNext, nextId }: Props) {
  const text = textById(textId)!
  const words = useMemo(() => parseText(text.text), [text])
  const expected = useMemo(() => expectedTokens(words), [words])
  const breaths = words.filter((w) => w.breathAfter).length
  const settings = progress.settings
  const [target, setTarget] = useState(settings.targetWpm)
  const [showPacer, setShowPacer] = useState(settings.showPacer)
  const [result, setResult] = useState<{ r: ReadingResult; audioUrl: string | null; xp: number; badges: BadgeDef[] } | null>(null)
  const [modelPlaying, setModelPlaying] = useState(false)

  const rec = useRecorder({
    audio: settings.audioAnalysis,
    record: settings.keepRecording,
    onAudioConflict: () => onProgress({ ...progress, settings: { ...settings, audioAnalysis: false } }),
  })

  const schedule = useMemo(() => pacerSchedule(words, target), [words, target])
  const live = useMemo(() => {
    if (rec.phase !== 'recording' || !rec.transcript) return null
    return align(words, expected, normalizeWords(rec.transcript))
  }, [rec.phase, rec.transcript, words, expected])
  const position = live?.position ?? -1
  const pacer = rec.phase === 'recording' && showPacer ? pacerIndexAt(schedule, rec.elapsed - 0.4) : -1

  // Débit en direct, mesuré sur les 8 dernières secondes.
  const samples = useRef<{ t: number; p: number }[]>([])
  useEffect(() => {
    if (rec.phase !== 'recording') {
      samples.current = []
      return
    }
    samples.current.push({ t: rec.elapsed, p: position })
    samples.current = samples.current.filter((s) => rec.elapsed - s.t <= 8)
  }, [rec.elapsed, position, rec.phase])
  let liveWpm: number | null = null
  if (rec.phase === 'recording' && rec.elapsed > 3 && position >= 0 && samples.current.length > 2) {
    const first = samples.current[0]
    const dt = rec.elapsed - first.t
    if (dt > 2) liveWpm = Math.round(((position - first.p) / dt) * 60)
    if (rec.elapsed < 8) liveWpm = Math.round(((position + 1) / rec.elapsed) * 60)
  }

  const ahead = showPacer && pacer >= 0 && position - pacer > 5
  const finished = position >= words.length - 1

  // Arrêt automatique un peu après le dernier mot.
  useEffect(() => {
    if (!finished || rec.phase !== 'recording') return
    const t = setTimeout(() => void handleStop(), 1500)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished, rec.phase, rec.transcript])

  async function handleStop() {
    const out = await rec.stop()
    if (!out) return
    const r = analyzeReading(words, out.transcript, out.timing, out.recognition)
    if (out.recognition && r.wordsRead < 3) {
      rec.setError('Je n’ai presque rien entendu. Rapproche-toi du micro et réessaie.')
      return
    }
    const xp = xpForReading(r, target)
    const { progress: next, newBadges } = recordSession(progress, {
      id: uid(),
      date: new Date().toISOString(),
      type: 'reading',
      refId: text.id,
      title: text.title,
      wpm: r.wpm,
      clarity: r.clarity,
      pauses: r.pauses,
      durationSec: Math.round(r.durationSec),
      xp,
    })
    onProgress(next)
    setResult({ r, audioUrl: out.audioUrl, xp, badges: newBadges })
  }

  function playModel() {
    if (modelPlaying) {
      stopSpeaking()
      setModelPlaying(false)
      return
    }
    setModelPlaying(true)
    const plain = text.text.replace(/[|{}]/g, ' ').replace(/\s+/g, ' ')
    speak(plain, target / 165, () => setModelPlaying(false))
  }

  useEffect(() => () => stopSpeaking(), [])

  const uni = UNIVERSES[text.universe]
  const style = { ['--hue' as string]: uni.hue }

  if (result) {
    const { r } = result
    const fb = [speedFeedback(r.wpm, target)]
    if (r.clarity !== null) fb.push(clarityFeedback(r.clarity))
    if (r.pauses !== null) fb.push(pauseFeedback(r.pauses, breaths))
    const missed = r.alignment.status.filter((s) => s === 'missed' || s === 'approx').length
    return (
      <div className="screen" style={style}>
        <TopBar onBack={onBack} title={text.title} />
        <section className="results">
          <div className="metrics">
            <Metric label="Débit" value={r.wpm} unit=" mots/min" sub={`Cible : ${target}`} tone={fb[0].tone} />
            {r.clarity !== null && (
              <Metric label="Clarté" value={pct(r.clarity)} sub={missed ? `${missed} mot${missed > 1 ? 's' : ''} à retravailler` : 'Aucun mot raté'} tone={fb[1].tone} />
            )}
            {r.pauses !== null && <Metric label="Pauses" value={r.pauses} sub={`${breaths} souffles proposés`} tone={fb[fb.length - 1].tone} />}
            <Metric label="Durée" value={formatTime(r.durationSec)} sub={`${r.wordsRead}/${r.totalWords} mots`} />
          </div>
          <Reward xp={result.xp} totalXp={progress.xp} badges={result.badges} />
          <FeedbackList items={fb} />
          {result.audioUrl && <AudioReplay url={result.audioUrl} />}
          {r.clarity !== null && (
            <div className="card">
              <div className="card-head">
                <h3>Ton texte, mot par mot</h3>
                <div className="legend">
                  <span className="lg lg-ok">clair</span>
                  <span className="lg lg-approx">approximatif</span>
                  <span className="lg lg-missed">pas compris</span>
                </div>
              </div>
              <p className="hint">Touche un mot souligné pour l’entendre, puis répète-le à voix haute.</p>
              <TextView words={words} mode="result" status={r.alignment.status} />
            </div>
          )}
          <div className="actions">
            <button className="btn btn-ghost" onClick={() => setResult(null)}>
              <Icon name="refresh" /> Recommencer
            </button>
            {nextId && (
              <button className="btn btn-primary" onClick={() => onNext(nextId)}>
                Texte suivant <Icon name="arrow" />
              </button>
            )}
          </div>
        </section>
      </div>
    )
  }

  const busy = rec.phase !== 'idle'
  return (
    <div className={`screen reading ${busy ? 'is-busy' : ''}`} style={style}>
      <TopBar
        onBack={() => {
          rec.cancel()
          onBack()
        }}
        title={
          <span className="title-stack">
            <small>{uni.label}</small>
            {text.title}
          </span>
        }
        right={<LevelDots level={text.level} />}
      />

      {!busy && (
        <div className="prep">
          <p className="intro">{text.intro}</p>
          <div className="prep-row">
            <span className="chip chip-focus">
              <Icon name="bulb" size={18} /> {text.focus}
            </span>
          </div>
          <div className="prep-controls">
            <label className="stepper">
              <span>Vitesse du guide</span>
              <button onClick={() => setTarget(Math.max(100, target - 10))} aria-label="Plus lent">−</button>
              <b>{target}</b>
              <button onClick={() => setTarget(Math.min(180, target + 10))} aria-label="Plus rapide">+</button>
              <small>mots/min</small>
            </label>
            <label className="toggle">
              <input type="checkbox" checked={showPacer} onChange={(e) => setShowPacer(e.target.checked)} />
              <span className="toggle-ui" />
              Guide lumineux
            </label>
            {speechSynthesisSupported() && (
              <button className="btn btn-small btn-ghost" onClick={playModel}>
                <Icon name={modelPlaying ? 'pause' : 'speaker'} size={18} /> {modelPlaying ? 'Stop' : 'Écouter le rythme'}
              </button>
            )}
          </div>
          {!rec.recognition && (
            <p className="warn">
              Ce navigateur ne propose pas la dictée : seul le débit global sera mesuré. Ouvre l’app dans Safari pour l’analyse complète.
            </p>
          )}
        </div>
      )}

      <div className="text-stage">
        <TextView words={words} mode={rec.phase === 'recording' ? 'live' : 'preview'} position={position} pacer={pacer} />
      </div>

      <footer className="dock">
        {rec.phase === 'recording' ? (
          <div className="dock-info">
            <SpeedMeter wpm={liveWpm} target={target} />
            <div className={`coach ${ahead ? 'coach-warn' : ''}`}>
              {ahead ? 'Tu dépasses le guide : respire, ralentis.' : rec.transcript ? 'Reste derrière le guide lumineux.' : 'Vas-y, je t’écoute.'}
            </div>
          </div>
        ) : (
          <div className="dock-info">
            <p className="dock-tip">
              Lis à voix haute en suivant le <span className="tag-pacer">guide lumineux</span>. Respire à chaque <span className="breath breath-inline" /> .
            </p>
          </div>
        )}
        <div className="dock-rec">
          <RecordButton phase={rec.phase} count={rec.count} level={rec.level} onStart={rec.start} onStop={() => void handleStop()} label="Touche pour lire" />
          {rec.phase === 'recording' && <span className="timer">{formatTime(rec.elapsed)}</span>}
        </div>
      </footer>
      {rec.error && (
        <div className="toast" role="alert" onClick={() => rec.setError(null)}>
          {rec.error}
        </div>
      )}
    </div>
  )
}
