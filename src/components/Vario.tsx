import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { align } from '../lib/align.ts'
import { speakingSeconds } from '../lib/analysis.ts'
import {
  analyzeVario, buildCourse, dec, courseSchedule, gearZone, surpriseCourse, xpForVario, type Course, type VarioResult,
} from '../lib/games.ts'
import { pacerIndexAt } from '../lib/pacer.ts'
import { recordSession, uid, type BadgeDef, type Progress } from '../lib/storage.ts'
import { expectedTokens, normalizeWords } from '../lib/text.ts'
import { useRecorder } from '../lib/useRecorder.ts'
import { TEXTS, UNIVERSES, type Universe } from '../data/texts.ts'
import { VARIO_TEXTS, type Gear } from '../data/vario.ts'
import { AudioReplay, Icon, LevelDots, RecordButton, TopBar, formatTime, pct } from './ui.tsx'
import { FeedbackList, Metric, Reward, SpeedMeter, TextView } from './shared.tsx'
import type { Feedback } from '../lib/analysis.ts'

export const GEAR: Record<Gear, { label: string; marks: string; tip: string }> = {
  slow: { label: 'Lent', marks: '›', tip: 'Allonge les voyelles, pose chaque mot.' },
  normal: { label: 'Normal', marks: '››', tip: 'Ton rythme idéal, celui qu’on écoute avec plaisir.' },
  fast: { label: 'Rapide', marks: '›››', tip: 'Accélère, mais garde chaque syllabe nette.' },
}

export function GearTag({ gear, hidden }: { gear: Gear; hidden?: boolean }) {
  if (hidden) return <span className="gear-tag gear-hidden">?</span>
  return (
    <span className={`gear-tag gear-${gear}`}>
      <b>{GEAR[gear].marks}</b> {GEAR[gear].label}
    </span>
  )
}

interface Props {
  progress: Progress
  onProgress: (p: Progress) => void
  onBack: () => void
}

type Choice = { kind: 'text'; id: string } | { kind: 'surprise'; id: string; seed: number }

function randomReading(exclude?: string) {
  const pool = TEXTS.filter((t) => t.id !== exclude)
  return pool[Math.floor(Math.random() * pool.length)].id
}

export function Vario({ progress, onProgress, onBack }: Props) {
  const [choice, setChoice] = useState<Choice | null>(null)

  if (choice) {
    const sorted = [...VARIO_TEXTS].sort((a, b) => a.level - b.level)
    const nextText = choice.kind === 'text' ? sorted[sorted.findIndex((t) => t.id === choice.id) + 1] : null
    return (
      <VarioPlay
        key={choice.kind + choice.id + (choice.kind === 'surprise' ? choice.seed : '')}
        choice={choice}
        progress={progress}
        onProgress={onProgress}
        onBack={() => setChoice(null)}
        onNext={
          choice.kind === 'surprise'
            ? () => setChoice({ kind: 'surprise', id: randomReading(choice.id), seed: Date.now() })
            : nextText
              ? () => setChoice({ kind: 'text', id: nextText.id })
              : null
        }
      />
    )
  }

  const best = (id: string) => {
    const list = progress.sessions.filter((s) => s.type === 'vario' && s.refId === id)
    return list.length ? list[list.length - 1].detail : null
  }

  return (
    <div className="screen">
      <TopBar onBack={onBack} title="Vario Speed" />
      <p className="intro center">
        Chaque passage impose une vitesse. Le guide lumineux change d’allure : suis-le, et fais vraiment entendre la différence entre lent et rapide.
      </p>
      <div className="gear-legend">
        <GearTag gear="slow" /> <GearTag gear="normal" /> <GearTag gear="fast" />
        <span className="hold-tag">⏸ silence</span>
      </div>
      <button className="daily surprise" style={{ ['--hue' as string]: 200 }} onClick={() => setChoice({ kind: 'surprise', id: randomReading(), seed: Date.now() })}>
        <span className="daily-tag">Mode surprise</span>
        <span className="daily-title">Feu rouge, feu vert</span>
        <span className="daily-sub">Un texte de la bibliothèque, et des vitesses qui tombent au dernier moment.</span>
        <span className="daily-go"><Icon name="arrow" /></span>
      </button>
      <div className="library">
        {[...VARIO_TEXTS].sort((a, b) => a.level - b.level).map((t) => {
          const u = UNIVERSES[t.universe]
          const b = best(t.id)
          return (
            <button key={t.id} className="text-card" style={{ ['--hue' as string]: u.hue }} onClick={() => setChoice({ kind: 'text', id: t.id })}>
              <span className="text-card-top">
                <span className="uni">{u.label}</span>
                <LevelDots level={t.level} />
              </span>
              <span className="text-card-title">{t.title}</span>
              <span className="gear-strip" aria-hidden="true">
                {t.segments.map((s, k) => (
                  <i key={k} className={`gs-${s.gear}`} style={{ flexGrow: s.text.split(' ').length }} />
                ))}
              </span>
              {b && <span className="text-card-best"><span>Dernière fois : {b}</span></span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function VarioPlay({ choice, progress, onProgress, onBack, onNext }: {
  choice: Choice
  progress: Progress
  onProgress: (p: Progress) => void
  onBack: () => void
  onNext: (() => void) | null
}) {
  const settings = progress.settings
  const target = settings.targetWpm
  const surprise = choice.kind === 'surprise'
  const meta = useMemo(() => {
    if (choice.kind === 'text') {
      const t = VARIO_TEXTS.find((x) => x.id === choice.id)!
      return { title: t.title, universe: t.universe as Universe, intro: t.intro, refId: t.id, level: t.level }
    }
    const t = TEXTS.find((x) => x.id === choice.id)!
    return { title: t.title, universe: t.universe, intro: 'Les vitesses se révèlent au fur et à mesure. Lis la bannière, adapte-toi.', refId: 'surprise', level: t.level }
  }, [choice])
  const course: Course = useMemo(() => {
    if (choice.kind === 'text') return buildCourse(VARIO_TEXTS.find((x) => x.id === choice.id)!.segments)
    return surpriseCourse(TEXTS.find((x) => x.id === choice.id)!.text)
  }, [choice])
  const { words, segs, segOf } = course
  const expected = useMemo(() => expectedTokens(words), [words])
  const schedule = useMemo(() => courseSchedule(course, target), [course, target])
  const [result, setResult] = useState<{ r: VarioResult; status: ReturnType<typeof align>['status']; audioUrl: string | null; xp: number; badges: BadgeDef[]; wpm: number } | null>(null)

  const rec = useRecorder({
    audio: settings.audioAnalysis,
    record: settings.keepRecording,
    onAudioConflict: () => onProgress({ ...progress, settings: { ...settings, audioAnalysis: false } }),
  })
  const recording = rec.phase === 'recording'
  const live = useMemo(() => (recording && rec.transcript ? align(words, expected, normalizeWords(rec.transcript)) : null), [recording, rec.transcript, words, expected])
  const position = live?.position ?? -1
  const pacer = recording ? pacerIndexAt(schedule, rec.elapsed - 0.4) : -1

  // Historique (temps, position) pour mesurer chaque segment après coup.
  const positions = useRef<{ t: number; p: number }[]>([])
  useEffect(() => {
    if (!recording) return
    if (live) positions.current.push({ t: rec.elapsed, p: live.position })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live])
  useEffect(() => {
    if (rec.phase === 'countdown') positions.current = []
  }, [rec.phase])

  // Segment en cours : celui du guide, ou de la lecture si elle est devant.
  const focus = Math.min(words.length - 1, Math.max(position + 1, pacer, 0))
  const cur = recording ? segOf[focus] : 0
  const seg = segs[cur]
  const zone = gearZone(seg.gear, target)
  const t = rec.elapsed - 0.4
  const holdSeg = recording ? segs.find((s) => s.hold && t >= schedule[s.end + 1] - s.hold && t < schedule[s.end + 1]) : undefined

  // Débit en direct sur les 5 dernières secondes.
  const win = positions.current.filter((s) => rec.elapsed - s.t <= 5)
  let liveWpm: number | null = null
  if (recording && win.length >= 2 && position >= 0) {
    const dt = rec.elapsed - win[0].t
    if (dt >= 2) liveWpm = Math.max(0, Math.round(((position - win[0].p) / dt) * 60))
  }

  const finished = position >= words.length - 1
  useEffect(() => {
    if (!finished || !recording) return
    const tm = setTimeout(() => void handleStop(), 1500)
    return () => clearTimeout(tm)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished, recording, rec.transcript])

  async function handleStop() {
    const out = await rec.stop()
    if (!out) return
    const alignment = align(words, expected, normalizeWords(out.transcript))
    if (out.recognition && alignment.wordsRead < 4) {
      rec.setError('Je n’ai presque rien entendu. Rapproche-toi du micro et réessaie.')
      return
    }
    if (!out.recognition) {
      rec.setError('Vario Speed a besoin de la dictée de Safari pour suivre ta lecture.')
      return
    }
    const r = analyzeVario(course, positions.current, alignment, out.frames, out.timing.startedAt, target)
    const wpm = Math.round(alignment.wordsRead / (speakingSeconds(out.timing) / 60))
    const xp = xpForVario(r)
    const extra = r.measured >= 3 && r.measured === segs.length && r.hits === r.measured ? ['gearbox'] : []
    const { progress: next, newBadges } = recordSession(
      progress,
      {
        id: uid(),
        date: new Date().toISOString(),
        type: 'vario',
        refId: meta.refId,
        title: surprise ? `Surprise : ${meta.title}` : meta.title,
        wpm,
        clarity: r.clarity,
        pauses: null,
        durationSec: Math.round(speakingSeconds(out.timing)),
        detail: `${r.hits}/${r.measured} vitesses`,
        xp,
      },
      extra,
    )
    onProgress(next)
    setResult({ r, status: alignment.status, audioUrl: out.audioUrl, xp, badges: newBadges, wpm })
  }

  const uni = UNIVERSES[meta.universe]
  const style = { ['--hue' as string]: uni.hue }

  // Repères de vitesse dans le texte ; en mode surprise, cachés jusqu'au dernier moment.
  const revealed = surprise ? (recording ? cur : result ? segs.length : 0) : segs.length
  const before: Record<number, ReactNode> = {}
  const after: Record<number, ReactNode> = {}
  segs.forEach((s, k) => {
    before[s.start] = <GearTag gear={s.gear} hidden={k > revealed} />
    if (s.hold) after[s.end] = <span className="hold-tag">⏸ {dec(s.hold).replace(',0', '')} s</span>
  })
  const wordClass = (i: number) => (segOf[i] <= revealed ? `g-${segs[segOf[i]].gear}` : '')

  if (result) {
    const { r } = result
    const fb = varioFeedback(r)
    return (
      <div className="screen" style={style}>
        <TopBar onBack={onBack} title={meta.title} />
        <section className="results">
          <div className="metrics">
            <Metric label="Vitesses" value={`${r.hits}/${r.measured}`} sub={r.measured < segs.length ? `${segs.length - r.measured} non mesurée${segs.length - r.measured > 1 ? 's' : ''}` : 'passages réussis'} tone={r.hits === r.measured ? 'great' : r.hits >= r.measured / 2 ? 'good' : 'work'} />
            {r.contrast !== null && (
              <Metric label="Amplitude" value={`×${dec(r.contrast)}`} sub="rapide ÷ lent" tone={r.contrast >= 1.6 ? 'great' : r.contrast >= 1.3 ? 'good' : 'work'} />
            )}
            {r.holds > 0 && <Metric label="Silences" value={`${r.holdsOk}/${r.holds}`} sub="pauses dramatiques" tone={r.holdsOk === r.holds ? 'great' : 'good'} />}
            {r.clarity !== null && <Metric label="Clarté" value={pct(r.clarity)} tone={r.clarity >= 0.85 ? 'great' : r.clarity >= 0.7 ? 'good' : 'work'} />}
          </div>
          <Reward xp={result.xp} totalXp={progress.xp} badges={result.badges} />
          <div className="card">
            <div className="card-head">
              <h3>Passage par passage</h3>
              <span className="legend"><span className="lg lg-band">zone visée</span></span>
            </div>
            <ol className="seg-list">
              {r.segs.map((s, k) => {
                const z = gearZone(s.gear, target).zone
                const x = (v: number) => ((Math.max(60, Math.min(260, v)) - 60) / 200) * 100
                return (
                  <li key={k} className={`seg-row ${s.hit === true ? 'seg-ok' : s.hit === false ? 'seg-miss' : 'seg-na'}`}>
                    <GearTag gear={s.gear} />
                    <span className="seg-track">
                      <i className="seg-zone" style={{ left: `${x(z[0])}%`, width: `${x(z[1]) - x(z[0])}%` }} />
                      {s.wpm !== null && <i className="seg-dot" style={{ left: `${x(s.wpm)}%` }} />}
                    </span>
                    <span className="seg-val">{s.wpm !== null ? `${s.wpm}` : '—'}<small> m/min</small></span>
                    <span className="seg-verdict">{segVerdict(s, z)}</span>
                    {s.hold > 0 && (
                      <span className={`seg-hold ${s.holdOk ? 'ok' : ''}`}>
                        ⏸ {s.holdSec !== null ? `${dec(s.holdSec)} s sur ${dec(s.hold)} s` : `${s.hold} s demandées`}
                      </span>
                    )}
                  </li>
                )
              })}
            </ol>
          </div>
          <FeedbackList items={fb} />
          {result.audioUrl && <AudioReplay url={result.audioUrl} />}
          <div className="card">
            <div className="card-head">
              <h3>Ton texte, mot par mot</h3>
              <div className="legend">
                <span className="lg lg-ok">clair</span>
                <span className="lg lg-approx">approximatif</span>
                <span className="lg lg-missed">pas compris</span>
              </div>
            </div>
            <TextView words={words} mode="result" status={result.status} before={before} after={after} />
          </div>
          <div className="actions">
            <button className="btn btn-ghost" onClick={() => setResult(null)}>
              <Icon name="refresh" /> Recommencer
            </button>
            {onNext && (
              <button className="btn btn-primary" onClick={onNext}>
                {surprise ? 'Nouvelle surprise' : 'Texte suivant'} <Icon name="arrow" />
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
            <small>{surprise ? 'Mode surprise' : uni.label}</small>
            {meta.title}
          </span>
        }
        right={<LevelDots level={meta.level} />}
      />
      {!busy && (
        <div className="prep">
          <p className="intro">{meta.intro}</p>
          <p className="hint">
            Vitesses calées sur ton débit cible ({target} mots/min) : lent ≈ {gearZone('slow', target).wpm}, rapide ≈ {gearZone('fast', target).wpm}.
          </p>
          {!rec.recognition && <p className="warn">Ce jeu a besoin de la dictée : ouvre l’app dans Safari.</p>}
        </div>
      )}

      {recording && (
        <div key={cur + (holdSeg ? 'h' : '')} className={`gear-banner gear-${holdSeg ? 'hold' : seg.gear} ${surprise ? 'is-flash' : ''}`}>
          {holdSeg ? (
            <>
              <b>⏸ Silence</b>
              <span>Tiens la pause… laisse planer.</span>
            </>
          ) : (
            <>
              <b>{GEAR[seg.gear].marks} {GEAR[seg.gear].label}</b>
              <span>{GEAR[seg.gear].tip}</span>
            </>
          )}
        </div>
      )}

      <div className="text-stage">
        <TextView words={words} mode={recording ? 'live' : 'preview'} position={position} pacer={pacer} before={before} after={after} wordClass={wordClass} />
      </div>

      <footer className="dock">
        {recording ? (
          <div className="dock-info">
            <SpeedMeter wpm={liveWpm} target={zone.wpm} zone={zone.zone} />
          </div>
        ) : (
          <div className="dock-info">
            <p className="dock-tip">Suis le <span className="tag-pacer">guide lumineux</span> : il ralentit et accélère avec le texte.</p>
          </div>
        )}
        <div className="dock-rec">
          <RecordButton phase={rec.phase} count={rec.count} level={rec.level} onStart={rec.start} onStop={() => void handleStop()} label="Touche pour lire" />
          {recording && <span className="timer">{formatTime(rec.elapsed)}</span>}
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

function segVerdict(s: VarioResult['segs'][number], z: [number, number]): string {
  if (s.wpm === null) return 'pas mesuré'
  if (s.hit) return s.gear === 'slow' ? 'bien posé' : s.gear === 'fast' ? 'rapide et net' : 'pile au bon rythme'
  if (s.gear === 'fast' && s.wpm >= z[0]) return 'rapide, mais des mots avalés'
  if (s.wpm > z[1]) return 'trop rapide'
  return 'trop lent'
}

function varioFeedback(r: VarioResult): Feedback[] {
  const fb: Feedback[] = []
  const missed = (g: Gear) => r.segs.filter((s) => s.gear === g && s.hit === false)
  if (r.measured && r.hits === r.measured) fb.push({ tone: 'great', title: 'Boîte de vitesses parfaite', text: 'Tu passes de lent à rapide quand tu le décides. C’est ça, maîtriser son débit.' })
  const slowMiss = missed('slow')
  if (slowMiss.length)
    fb.push({ tone: 'work', title: 'Le lent, ton défi', text: 'Ralentir est plus dur qu’accélérer. Allonge les voyelles (« looongtemps ») et marque un temps à chaque virgule.' })
  const fastMiss = missed('fast')
  if (fastMiss.some((s) => (s.clarity ?? 1) < 0.75))
    fb.push({ tone: 'work', title: 'Rapide, mais flou', text: 'En accélérant, des mots disparaissent. Va vite avec la bouche grande ouverte, et garde les consonnes de fin.' })
  else if (fastMiss.length) fb.push({ tone: 'good', title: 'Ose accélérer', text: 'Tes passages rapides peuvent l’être encore plus. Le guide te montre l’allure.' })
  if (missed('normal').length) fb.push({ tone: 'good', title: 'Retrouve ton rythme', text: 'Après un passage lent ou rapide, reviens à ton allure normale : c’est le plus subtil.' })
  if (r.contrast !== null) {
    if (r.contrast < 1.3) fb.push({ tone: 'work', title: 'Des vitesses trop proches', text: 'Lent et rapide se ressemblent encore. Exagère la différence, comme un acteur.' })
    else if (r.contrast >= 1.6) fb.push({ tone: 'great', title: 'Belle amplitude', text: `Tu vas ${dec(r.contrast)} fois plus vite en rapide qu’en lent. On entend vraiment le changement.` })
  }
  if (r.holds && r.holdsOk < r.holds) fb.push({ tone: 'good', title: 'Tiens le silence', text: 'Une pause dramatique doit durer. Compte dans ta tête « un, deux » avant de reprendre.' })
  else if (r.holds) fb.push({ tone: 'great', title: 'Silences maîtrisés', text: 'Tes pauses dramatiques font monter la tension. Parfait.' })
  return fb.slice(0, 4)
}
