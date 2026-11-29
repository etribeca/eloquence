import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { align, type Alignment } from '../lib/align.ts'
import type { Feedback } from '../lib/analysis.ts'
import {
  analyzeDub, buildScript, MEASURABLE_MOODS, MOOD_LABEL, slotSeconds, xpForDub, type DubResult, type DubStatus,
} from '../lib/games.ts'
import { speak, speechSynthesisSupported, stopSpeaking, unlockSpeech } from '../lib/speech.ts'
import { recordSession, uid, type BadgeDef, type Progress } from '../lib/storage.ts'
import { countSyllables, expectedTokens, normalizeWords } from '../lib/text.ts'
import { useRecorder } from '../lib/useRecorder.ts'
import { UNIVERSES } from '../data/texts.ts'
import { SCENES, type Scene } from '../data/scenes.ts'
import { Icon, LevelDots, RecordButton, TopBar, pct } from './ui.tsx'
import { FeedbackList, Metric, Reward } from './shared.tsx'

interface Props {
  progress: Progress
  onProgress: (p: Progress) => void
  onBack: () => void
}

export function Dubbing({ progress, onProgress, onBack }: Props) {
  const [current, setCurrent] = useState<string | null>(null)
  if (current) {
    const sorted = [...SCENES].sort((a, b) => a.level - b.level)
    const next = sorted[sorted.findIndex((s) => s.id === current) + 1]
    return (
      <DubPlay
        key={current}
        scene={SCENES.find((s) => s.id === current)!}
        progress={progress}
        onProgress={onProgress}
        onBack={() => setCurrent(null)}
        onNext={next ? () => setCurrent(next.id) : null}
      />
    )
  }
  const last = (id: string) => [...progress.sessions].reverse().find((s) => s.type === 'dub' && s.refId === id)?.detail
  return (
    <div className="screen">
      <TopBar onBack={onBack} title="Doublage" />
      <p className="intro center">
        Tu doubles un personnage. Chaque réplique a son temps, comme au studio : commence quand ta bande apparaît, et ne finis ni trop tôt ni trop tard.
      </p>
      <div className="library">
        {[...SCENES].sort((a, b) => a.level - b.level).map((s) => {
          const u = UNIVERSES[s.universe]
          const d = last(s.id)
          return (
            <button key={s.id} className="text-card" style={{ ['--hue' as string]: u.hue }} onClick={() => setCurrent(s.id)}>
              <span className="text-card-top">
                <span className="uni">{u.label}</span>
                <LevelDots level={s.level} />
              </span>
              <span className="text-card-title">{s.title}</span>
              <span className="text-card-focus">Tu joues {s.you}, face {faceA(s.partner)}.</span>
              {d && <span className="text-card-best"><span>Dernière prise : {d}</span></span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}

const STATUS: Record<DubStatus, { label: string; tone: 'great' | 'good' | 'work' | 'neutral' }> = {
  sync: { label: 'Synchro', tone: 'great' },
  late: { label: 'En retard', tone: 'work' },
  over: { label: 'Débordé', tone: 'work' },
  rushed: { label: 'Trop rapide', tone: 'work' },
  silent: { label: 'Pas entendu', tone: 'work' },
  unknown: { label: '—', tone: 'neutral' },
}

// Accolades retirées, espaces insécables avant la ponctuation double.
const clean = (t: string) => t.replace(/[{}]/g, '').replace(/ ([!?:;»])/g, '\u00a0$1').replace(/« /g, '«\u00a0')

/** « face au livreur », « face à la reine », « face à Minho ». */
function faceA(name: string): string {
  if (/^le /i.test(name)) return 'au ' + name.slice(3)
  if (/^les /i.test(name)) return 'aux ' + name.slice(4)
  if (/^la /i.test(name)) return 'à la ' + name.slice(3)
  if (/^l[’']/i.test(name)) return 'à l’' + name.slice(2)
  return 'à ' + name
}

function syllableTimeline(text: string): number[] {
  // Part cumulée de la réplique à la fin de chaque mot (pour la bande rythmo).
  const ws = clean(text).split(/ +/).filter(Boolean)
  const syl = ws.map((w) => Math.max(1, countSyllables(w)))
  const total = syl.reduce((a, b) => a + b, 0)
  let acc = 0
  return syl.map((s) => (acc += s) / total)
}

interface Slot {
  start: number
  end: number
}

function DubPlay({ scene, progress, onProgress, onBack, onNext }: {
  scene: Scene
  progress: Progress
  onProgress: (p: Progress) => void
  onBack: () => void
  onNext: (() => void) | null
}) {
  const settings = progress.settings
  const canSpeak = speechSynthesisSupported()
  const [voice, setVoice] = useState(canSpeak)
  const script = useMemo(() => buildScript(scene), [scene])
  const expected = useMemo(() => expectedTokens(script.words), [script])
  const durations = useMemo(
    () => scene.lines.map((l) => (l.who === 'you' ? slotSeconds(l.text, scene.level, l.mood) : slotSeconds(l.text, scene.level, 'neutre') * 0.9)),
    [scene],
  )
  const rec = useRecorder({ audio: true, record: settings.keepRecording, raw: true })
  const [line, setLine] = useState(-1)
  const [result, setResult] = useState<{ r: DubResult; slots: Slot[]; audioUrl: string | null; t0: number; xp: number; badges: BadgeDef[] } | null>(null)
  const slots = useRef<Slot[]>([])
  const run = useRef(0)
  const timers = useRef<number[]>([])
  const voiceRef = useRef(voice)
  voiceRef.current = voice

  const clearTimers = () => {
    timers.current.forEach((t) => clearTimeout(t))
    timers.current = []
  }
  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms))

  // Déroulé de la scène dès le « Go ».
  useEffect(() => {
    if (rec.phase !== 'recording') return
    const id = ++run.current
    slots.current = []
    const playLine = (i: number) => {
      if (run.current !== id) return
      if (i >= scene.lines.length) {
        setLine(scene.lines.length)
        later(() => void finish(), 700)
        return
      }
      const l = scene.lines[i]
      setLine(i)
      const start = performance.now()
      slots.current[i] = { start, end: start + durations[i] * 1000 }
      const next = (gap: number) => {
        if (run.current !== id) return
        if (l.who === 'partner') slots.current[i].end = performance.now()
        later(() => playLine(i + 1), gap)
      }
      if (l.who === 'partner' && voiceRef.current) {
        let done = false
        const end = () => {
          if (done) return
          done = true
          next(350)
        }
        speak(clean(l.text), scene.level === 3 ? 1.05 : 1, end, scene.partnerVoice)
        later(end, durations[i] * 1000 * 1.8 + 2000) // si la synthèse ne prévient pas
      } else {
        later(() => next(l.who === 'you' ? 500 : 250), durations[i] * 1000)
      }
    }
    later(() => playLine(0), 900)
    return () => {
      clearTimers()
      stopSpeaking()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rec.phase === 'recording'])

  useEffect(() => () => {
    run.current++
    clearTimers()
    stopSpeaking()
  }, [])

  function begin() {
    unlockSpeech()
    setLine(-1)
    rec.start()
  }

  async function finish() {
    run.current++
    clearTimers()
    stopSpeaking()
    const out = await rec.stop()
    setLine(-1)
    if (!out) return
    const done = slots.current.filter(Boolean).length
    const mine = scene.lines.filter((l, i) => l.who === 'you' && slots.current[i]).length
    if (!mine) {
      rec.setError('La scène s’est arrêtée avant ta première réplique.')
      return
    }
    const alignment: Alignment | null = out.recognition ? align(script.words, expected, normalizeWords(out.transcript)) : null
    const r = analyzeDub(scene, script, alignment, slots.current, out.frames)
    const xp = xpForDub(r)
    const allMine = scene.lines.filter((l) => l.who === 'you').length
    const extra = done >= scene.lines.length && r.measured === allMine && r.sync === allMine && allMine >= 4 ? ['dubber'] : []
    const { progress: next, newBadges } = recordSession(
      progress,
      {
        id: uid(),
        date: new Date().toISOString(),
        type: 'dub',
        refId: scene.id,
        title: scene.title,
        wpm: null,
        clarity: r.clarity,
        pauses: null,
        durationSec: Math.round((performance.now() - out.timing.startedAt) / 1000),
        detail: r.measured ? `${r.sync}/${r.measured} synchro` : undefined,
        xp,
      },
      extra,
    )
    onProgress(next)
    setResult({ r, slots: [...slots.current], audioUrl: out.audioUrl, t0: out.timing.startedAt, xp, badges: newBadges })
  }

  const uni = UNIVERSES[scene.universe]
  const style = { ['--hue' as string]: uni.hue }
  const header = (
    <TopBar
      onBack={() => {
        run.current++
        clearTimers()
        stopSpeaking()
        rec.cancel()
        onBack()
      }}
      title={
        <span className="title-stack">
          <small>{uni.label}</small>
          {scene.title}
        </span>
      }
      right={<LevelDots level={scene.level} />}
    />
  )

  if (result) {
    return (
      <DubResults
        header={header}
        style={style}
        scene={scene}
        result={result}
        voice={voice}
        totalXp={progress.xp}
        onAgain={() => setResult(null)}
        onNext={onNext}
      />
    )
  }

  const recording = rec.phase === 'recording'
  if (!recording && rec.phase !== 'countdown') {
    return (
      <div className="screen dub" style={style}>
        {header}
        <p className="intro">{scene.intro}</p>
        <div className="dub-cast">
          <span className="dub-role dub-you"><small>Tu joues</small>{scene.you}</span>
          <span className="dub-role"><small>Face à</small>{scene.partner}</span>
        </div>
        <ol className="dub-script">
          {scene.lines.map((l, i) => (
            <li key={i} className={`dub-line dub-${l.who}`}>
              <span className="dub-who">{l.who === 'you' ? scene.you : scene.partner}</span>
              <span className="dub-text">{clean(l.text)}</span>
              {l.who === 'you' && l.mood !== 'neutre' && <span className={`mood mood-${l.mood}`}>{MOOD_LABEL[l.mood]}</span>}
            </li>
          ))}
        </ol>
        <div className="prep-controls">
          {canSpeak && (
            <label className="toggle">
              <input type="checkbox" checked={voice} onChange={(e) => setVoice(e.target.checked)} />
              <span className="toggle-ui" />
              {scene.partner} parle avec la voix de l’iPad
            </label>
          )}
        </div>
        <p className="hint">
          Pendant ta réplique, les mots s’allument au bon rythme : c’est la <b>bande rythmo</b> des studios de doublage. Finis avec elle, pas avant.
        </p>
        <footer className="dock dock-center">
          <RecordButton phase={rec.phase} count={rec.count} level={rec.level} onStart={begin} onStop={() => undefined} label="Moteur… action !" />
        </footer>
        {rec.error && (
          <div className="toast" role="alert" onClick={() => rec.setError(null)}>
            {rec.error}
          </div>
        )}
      </div>
    )
  }

  // Pendant la prise.
  const l = line >= 0 && line < scene.lines.length ? scene.lines[line] : null
  const slot = line >= 0 ? slots.current[line] : undefined
  const since = slot ? (performance.now() - slot.start) / 1000 : 0
  const frac = l ? Math.min(1, since / durations[line]) : 0
  const marks = l ? syllableTimeline(l.text) : []
  const lit = l?.who === 'you' ? marks.filter((m) => m <= frac / 0.85 + 0.001).length : 0
  const prev = line > 0 ? scene.lines[line - 1] : null
  const upcoming = line + 1 < scene.lines.length ? scene.lines[line + 1] : null
  return (
    <div className="screen dub dub-live" style={style}>
      {header}
      <div className="dub-stage">
        {rec.phase === 'countdown' || line < 0 ? (
          <p className="dub-clap">{rec.phase === 'countdown' ? 'Silence sur le plateau…' : 'Action !'}</p>
        ) : l ? (
          <>
            {prev && <p className="dub-prev">{clean(prev.text)}</p>}
            <div className={`dub-now dub-now-${l.who}`}>
              <span className="dub-who">{l.who === 'you' ? `À toi · ${scene.you}` : scene.partner}</span>
              {l.who === 'you' ? (
                <p className="dub-big">
                  {clean(l.text).split(/ +/).map((w, k) => (
                    <span key={k} className={k < lit ? 'rythmo-on' : ''}>{w} </span>
                  ))}
                </p>
              ) : (
                <p className="dub-big dub-partner-text">{clean(l.text)}</p>
              )}
              {l.who === 'you' && l.mood !== 'neutre' && <span className={`mood mood-${l.mood}`}>{MOOD_LABEL[l.mood]}</span>}
              {l.who === 'you' && (
                <span className="dub-bar"><i style={{ width: `${frac * 100}%` }} /></span>
              )}
            </div>
            {upcoming && (
              <p className="dub-next">
                <small>Ensuite · {upcoming.who === 'you' ? scene.you : scene.partner}</small> {clean(upcoming.text)}
              </p>
            )}
          </>
        ) : (
          <p className="dub-clap">Coupez !</p>
        )}
      </div>
      <footer className="dock dock-center">
        <RecordButton phase={rec.phase} count={rec.count} level={rec.level} onStart={() => undefined} onStop={() => void finish()} label="Arrêter la prise" />
      </footer>
      {rec.error && (
        <div className="toast" role="alert" onClick={() => rec.setError(null)}>
          {rec.error}
        </div>
      )}
    </div>
  )
}

function dubFeedback(r: DubResult): Feedback[] {
  const fb: Feedback[] = []
  const n = (s: DubStatus) => r.lines.filter((x) => x.status === s).length
  if (r.measured && r.sync === r.measured) fb.push({ tone: 'great', title: 'Calée au millimètre', text: 'Chaque réplique tombe pile dans son temps. Un vrai travail de studio.' })
  if (n('rushed') >= 1)
    fb.push({ tone: 'work', title: 'Tu finis trop tôt', text: 'En doublage, la bouche du personnage bouge encore ! Suis les mots qui s’allument et étire tes fins de phrase.' })
  if (n('late') >= 1) fb.push({ tone: 'work', title: 'Démarre plus vite', text: 'Lance ta réplique dès que ta bande apparaît, sans attendre.' })
  if (n('over') >= 1) fb.push({ tone: 'good', title: 'Ça déborde', text: 'Ta réplique dépasse son temps : enlève les petites hésitations au milieu.' })
  if (n('silent') >= 1) fb.push({ tone: 'good', title: 'Répliques muettes', text: 'Je n’ai pas entendu certaines répliques. Parle bien face à l’iPad.' })
  if (r.moodsMeasured) {
    if (r.moodsOk === r.moodsMeasured) fb.push({ tone: 'great', title: 'Émotions justes', text: 'On entend chaque émotion dans ta voix.' })
    else fb.push({ tone: 'good', title: 'Ose les émotions', text: 'Exagère : chuchote vraiment, monte le ton vraiment. Au micro, ce qui semble trop est souvent juste.' })
  }
  if (r.clarity !== null && r.clarity < 0.7) fb.push({ tone: 'work', title: 'Articule tes répliques', text: 'Des mots se sont perdus. En doublage, chaque syllabe doit passer.' })
  return fb.slice(0, 4)
}

function DubResults({ header, style, scene, result, voice, totalXp, onAgain, onNext }: {
  header: ReactNode
  style: CSSProperties
  scene: Scene
  result: { r: DubResult; slots: Slot[]; audioUrl: string | null; t0: number; xp: number; badges: BadgeDef[] }
  voice: boolean
  totalXp: number
  onAgain: () => void
  onNext: (() => void) | null
}) {
  const { r, slots, audioUrl, t0 } = result
  const audio = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState<number | null>(null)
  const token = useRef(0)
  const timers = useRef<number[]>([])

  const stop = () => {
    token.current++
    timers.current.forEach((t) => clearTimeout(t))
    timers.current = []
    stopSpeaking()
    audio.current?.pause()
    setPlaying(null)
  }
  useEffect(() => () => stop(), [])

  /** Montage : ta voix pour tes répliques, la voix de l'iPad (ou le texte) pour l'autre. */
  function playScene() {
    const a = audio.current
    if (!a) return
    unlockSpeech()
    // Débloque le lecteur audio pendant le tap (règle d'iOS).
    void a.play().then(() => a.pause()).catch(() => undefined)
    const id = ++token.current
    const step = (i: number) => {
      if (token.current !== id) return
      if (i >= scene.lines.length || !slots[i]) {
        setPlaying(null)
        return
      }
      setPlaying(i)
      const l = scene.lines[i]
      const s = slots[i]
      if (l.who === 'you') {
        a.currentTime = Math.max(0, (s.start - t0) / 1000 - 0.25)
        void a.play().catch(() => undefined)
        timers.current.push(window.setTimeout(() => {
          a.pause()
          step(i + 1)
        }, s.end - s.start + 500))
      } else if (voice) {
        let done = false
        const end = () => {
          if (done) return
          done = true
          timers.current.push(window.setTimeout(() => step(i + 1), 250))
        }
        speak(clean(l.text), 1, end, scene.partnerVoice)
        timers.current.push(window.setTimeout(end, (s.end - s.start) * 1.8 + 2000))
      } else {
        timers.current.push(window.setTimeout(() => step(i + 1), s.end - s.start + 250))
      }
    }
    timers.current.push(window.setTimeout(() => step(0), 150))
  }

  const fb = dubFeedback(r)
  const byLine = new Map(r.lines.map((x) => [x.line, x]))
  return (
    <div className="screen dub" style={style}>
      {header}
      <section className="results">
        <div className="metrics">
          <Metric label="Synchro" value={r.measured ? `${r.sync}/${r.measured}` : '—'} sub="répliques dans leur temps" tone={r.measured && r.sync === r.measured ? 'great' : r.sync >= r.measured / 2 ? 'good' : 'work'} />
          {r.moodsMeasured > 0 && <Metric label="Jeu" value={`${r.moodsOk}/${r.moodsMeasured}`} sub="émotions bien marquées" tone={r.moodsOk === r.moodsMeasured ? 'great' : 'good'} />}
          {r.clarity !== null && <Metric label="Clarté" value={pct(r.clarity)} tone={r.clarity >= 0.85 ? 'great' : r.clarity >= 0.7 ? 'good' : 'work'} />}
        </div>
        <Reward xp={result.xp} totalXp={totalXp} badges={result.badges} />
        {audioUrl && (
          <div className="replay">
            <div className="replay-head">
              <Icon name="clap" />
              <span>La scène montée</span>
            </div>
            <p className="hint">Ta voix pour tes répliques, {voice ? 'celle de l’iPad' : 'le texte'} pour {scene.partner.replace(/^(Le|La|Les|L’) /, (m) => m.toLowerCase())}.</p>
            <div className="actions">
              {playing === null ? (
                <button className="btn btn-primary" onClick={playScene}>
                  <Icon name="play" /> Voir la scène
                </button>
              ) : (
                <button className="btn btn-ghost" onClick={stop}>
                  <Icon name="pause" /> Stop
                </button>
              )}
            </div>
            <audio ref={audio} src={audioUrl} preload="auto" playsInline />
          </div>
        )}
        <FeedbackList items={fb} />
        <div className="card">
          <h3>Réplique par réplique</h3>
          <ol className="dub-script">
            {scene.lines.map((l, i) => {
              const x = byLine.get(i)
              return (
                <li key={i} className={`dub-line dub-${l.who} ${playing === i ? 'is-playing' : ''}`}>
                  <span className="dub-who">{l.who === 'you' ? scene.you : scene.partner}</span>
                  <span className="dub-text">{clean(l.text)}</span>
                  {x && (
                    <span className="dub-checks">
                      <span className={`check check-${STATUS[x.status].tone}`}>{STATUS[x.status].label}</span>
                      {x.clarity !== null && <span className="check">{pct(x.clarity)}</span>}
                      {MEASURABLE_MOODS.includes(x.mood) && x.moodOk !== null && (
                        <span className={`check ${x.moodOk ? 'check-great' : 'check-work'}`}>
                          {MOOD_LABEL[x.mood]} {x.moodOk ? '✓' : '?'}
                        </span>
                      )}
                    </span>
                  )}
                </li>
              )
            })}
          </ol>
        </div>
        <div className="actions">
          <button className="btn btn-ghost" onClick={onAgain}>
            <Icon name="refresh" /> Nouvelle prise
          </button>
          {onNext && (
            <button className="btn btn-primary" onClick={onNext}>
              Scène suivante <Icon name="arrow" />
            </button>
          )}
        </div>
      </section>
    </div>
  )
}
