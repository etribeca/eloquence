import { useEffect, useMemo, useState } from 'react'
import { analyzePitch, findKeyword, xpForPitch, type Feedback, type PitchResult } from '../lib/analysis.ts'
import { recordSession, uid, type BadgeDef, type Progress } from '../lib/storage.ts'
import { normalizeWords } from '../lib/text.ts'
import { useRecorder } from '../lib/useRecorder.ts'
import { KIND_LABEL, TOPICS } from '../data/topics.ts'
import { TRAILER_PROMPTS } from '../data/trailers.ts'
import { AudioReplay, Icon, RecordButton, Ring, TopBar, formatTime } from './ui.tsx'
import { FeedbackList, Metric, Reward } from './shared.tsx'

interface Props {
  progress: Progress
  onProgress: (p: Progress) => void
  onBack: () => void
  variant?: 'pitch' | 'trailer'
}

interface Subject {
  id: string
  prompt: string
  chip: string
}

const VARIANTS = {
  pitch: {
    title: 'Le Pitch',
    prep: 60,
    talk: 60,
    max: 120,
    slots: [
      { key: 'idea', label: 'Mon idée', ph: 'en 2-3 mots' },
      { key: 'r1', label: 'Raison 1', ph: 'une raison ou un exemple' },
      { key: 'r2', label: 'Raison 2', ph: 'une raison ou un exemple' },
      { key: 'end', label: 'Ma fin', ph: 'le mot-clé de ta conclusion' },
    ],
    subjects: TOPICS.map((t) => ({ id: t.id, prompt: t.prompt, chip: KIND_LABEL[t.kind] })) as Subject[],
    method: [
      ['Prépare', ' : une idée, deux raisons, une fin. Juste des mots-clés.'],
      ['Parle', ' environ une minute. Tes mots-clés s’allument quand tu les dis.'],
      ['Respire', ' entre chaque partie : une pause, c’est un signe de confiance.'],
    ],
    cta: 'Touche pour parler',
  },
  trailer: {
    title: 'Bande-annonce',
    prep: 30,
    talk: 30,
    max: 60,
    slots: [
      { key: 'hero', label: 'Le héros', ph: 'qui est-ce ?' },
      { key: 'problem', label: 'Le problème', ph: 'ce qui lui tombe dessus' },
      { key: 'twist', label: 'Le suspense', ph: 'la question qui reste' },
    ],
    subjects: TRAILER_PROMPTS.map((t) => ({ id: t.id, prompt: t.prompt, chip: t.kind === 'invente' ? 'À inventer' : 'Ta préférée' })) as Subject[],
    method: [
      ['Trois temps', ' : le héros, le problème, le suspense. Note un mot-clé pour chacun.'],
      ['Voix off', ' : grave, posée, avec des silences entre les plans. « Dans un monde… »'],
      ['Finis en suspens', ' : une question, un mystère. Donne envie de voir la suite.'],
    ],
    cta: 'Touche pour la voix off',
  },
}

function randomSubject(list: Subject[], exclude?: string): Subject {
  const pool = list.filter((t) => t.id !== exclude)
  return pool[Math.floor(Math.random() * pool.length)]
}

type Phase = 'topic' | 'prep' | 'talk' | 'result'

export function Pitch({ progress, onProgress, onBack, variant = 'pitch' }: Props) {
  const V = VARIANTS[variant]
  const SLOTS = V.slots
  const PREP_SEC = V.prep
  const TALK_SEC = V.talk
  const MAX_SEC = V.max
  const randomTopic = (exclude?: string) => randomSubject(V.subjects, exclude)
  const blank = () => SLOTS.map(() => '')
  const [topic, setTopic] = useState<Subject>(() => randomTopic())
  const [phase, setPhase] = useState<Phase>('topic')
  const [plan, setPlan] = useState<string[]>(blank)
  const [prepLeft, setPrepLeft] = useState(PREP_SEC)
  const [result, setResult] = useState<{ r: PitchResult; audioUrl: string | null; xp: number; badges: BadgeDef[] } | null>(null)
  const settings = progress.settings
  const rec = useRecorder({
    audio: settings.audioAnalysis,
    record: settings.keepRecording,
    onAudioConflict: () => onProgress({ ...progress, settings: { ...settings, audioAnalysis: false } }),
  })

  // Minuteur de préparation.
  useEffect(() => {
    if (phase !== 'prep') return
    if (prepLeft <= 0) {
      setPhase('talk')
      return
    }
    const t = setTimeout(() => setPrepLeft((s) => s - 1), 1000)
    return () => clearTimeout(t)
  }, [phase, prepLeft])

  // Arrêt de sécurité.
  useEffect(() => {
    if (rec.phase === 'recording' && rec.elapsed >= MAX_SEC) void handleStop()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rec.elapsed, rec.phase])

  const planItems = SLOTS.map((s, i) => ({ label: s.label, keyword: plan[i] }))
  const heardLive = useMemo(() => normalizeWords(rec.transcript), [rec.transcript])

  async function handleStop() {
    const out = await rec.stop()
    if (!out) return
    const r = analyzePitch(out.transcript, out.timing, planItems)
    if (out.recognition && r.wordCount < 5) {
      rec.setError('Je n’ai presque rien entendu. Rapproche-toi du micro et réessaie.')
      return
    }
    const xp = xpForPitch(r) + (variant === 'trailer' && r.wpm <= 155 && (r.pauses ?? 0) >= 3 ? 10 : 0)
    const said = r.ideas.filter((i) => i.said).length
    const allInOrder = r.ideas.length === SLOTS.length && said === r.ideas.length && r.inOrder
    const { progress: next, newBadges } = recordSession(progress, {
      id: uid(),
      date: new Date().toISOString(),
      type: variant,
      refId: topic.id,
      title: topic.prompt,
      wpm: r.wpm,
      clarity: null,
      pauses: r.pauses,
      durationSec: Math.round(r.durationSec),
      fillers: r.fillerTotal,
      ideas: { said, total: r.ideas.length, inOrder: r.inOrder },
      xp,
    }, variant === 'trailer' && allInOrder ? ['teaser'] : [])
    onProgress(next)
    setResult({ r, audioUrl: out.audioUrl, xp, badges: newBadges })
    setPhase('result')
  }

  function restart(newTopic: boolean) {
    if (newTopic) setTopic(randomTopic(topic.id))
    setPlan(blank())
    setPrepLeft(PREP_SEC)
    setResult(null)
    setPhase('topic')
  }

  const header = (
    <TopBar
      onBack={() => {
        rec.cancel()
        onBack()
      }}
      title={V.title}
    />
  )

  if (phase === 'topic') {
    return (
      <div className="screen pitch">
        {header}
        <div className="pitch-topic">
          <span className="chip">{topic.chip}</span>
          <h2 className="topic-text">{topic.prompt}</h2>
          <button className="btn btn-ghost btn-small" onClick={() => setTopic(randomTopic(topic.id))}>
            <Icon name="refresh" size={18} /> Autre sujet
          </button>
        </div>
        <ol className="method">
          {V.method.map(([b, rest]) => (
            <li key={b}><b>{b}</b>{rest}</li>
          ))}
        </ol>
        <div className="actions">
          <button className="btn btn-primary btn-big" onClick={() => setPhase('prep')}>
            Je prépare <Icon name="arrow" />
          </button>
        </div>
      </div>
    )
  }

  if (phase === 'prep') {
    return (
      <div className="screen pitch">
        {header}
        <div className="prep-head">
          <Ring value={prepLeft / PREP_SEC} size={96} tone="cyan">
            <b>{prepLeft}</b>
            <small>s</small>
          </Ring>
          <div>
            <h2 className="topic-text topic-small">{topic.prompt}</h2>
            <p className="hint">Note des mots-clés, pas des phrases. Tu les retrouveras pendant que tu parles.</p>
          </div>
        </div>
        <div className="plan">
          {SLOTS.map((s, i) => (
            <label key={s.key} className="plan-slot">
              <span className="plan-num">{i + 1}</span>
              <span className="plan-label">{s.label}</span>
              <input
                value={plan[i]}
                placeholder={s.ph}
                autoCapitalize="off"
                autoComplete="off"
                enterKeyHint="next"
                onChange={(e) => setPlan(plan.map((v, k) => (k === i ? e.target.value : v)))}
              />
            </label>
          ))}
        </div>
        <div className="actions">
          <button className="btn btn-primary btn-big" onClick={() => setPhase('talk')}>
            Je suis prête <Icon name="arrow" />
          </button>
        </div>
      </div>
    )
  }

  if (phase === 'talk') {
    const t = rec.phase === 'recording' ? rec.elapsed : 0
    return (
      <div className="screen pitch">
        {header}
        <h2 className="topic-text topic-small center">{topic.prompt}</h2>
        <div className={`cue-cards cue-cards-${SLOTS.length}`}>
          {SLOTS.map((s, i) => {
            const kw = plan[i].trim()
            const said = kw && rec.phase === 'recording' && findKeyword(kw, heardLive) >= 0
            return (
              <div key={s.key} className={`cue ${said ? 'cue-said' : ''} ${kw ? '' : 'cue-empty'}`}>
                <span className="cue-label">{s.label}</span>
                <span className="cue-kw">{kw || '—'}</span>
                {said && <Icon name="check" size={18} />}
              </div>
            )
          })}
        </div>
        <div className="talk-center">
          <Ring value={t / TALK_SEC} size={150} tone={t > TALK_SEC ? 'gold' : 'pink'}>
            <b>{formatTime(t)}</b>
            <small>{t > TALK_SEC ? 'conclus !' : `sur ${formatTime(TALK_SEC)}`}</small>
          </Ring>
        </div>
        <footer className="dock dock-center">
          <RecordButton phase={rec.phase} count={rec.count} level={rec.level} onStart={rec.start} onStop={() => void handleStop()} label={V.cta} />
        </footer>
        {rec.error && (
          <div className="toast" role="alert" onClick={() => rec.setError(null)}>
            {rec.error}
          </div>
        )}
      </div>
    )
  }

  // Résultats
  const { r } = result!
  const fb: Feedback[] = []
  const said = r.ideas.filter((i) => i.said).length
  if (r.ideas.length) {
    if (said === r.ideas.length && r.inOrder)
      fb.push({ tone: 'great', title: 'Plan respecté', text: 'Toutes tes idées sont là, dans l’ordre. C’est exactement ça, structurer.' })
    else if (said === r.ideas.length)
      fb.push({ tone: 'good', title: 'Tout est dit', text: 'Toutes tes idées y sont, mais pas dans l’ordre prévu. Suis ton plan pas à pas.' })
    else
      fb.push({ tone: 'work', title: `${said} idée${said > 1 ? 's' : ''} sur ${r.ideas.length}`, text: 'Certaines idées sont restées sur la feuille. Regarde tes mots-clés pendant que tu parles.' })
  } else {
    fb.push({ tone: 'good', title: 'Sans plan', text: 'La prochaine fois, note quelques mots-clés : c’est le secret pour ne pas se perdre.' })
  }
  if (r.fillerTotal === 0) fb.push({ tone: 'great', title: 'Zéro tic', text: 'Aucun « genre », « en fait » ou « du coup ». Impressionnant !' })
  else
    fb.push({
      tone: r.fillerTotal <= 3 ? 'good' : 'work',
      title: `${r.fillerTotal} mot${r.fillerTotal > 1 ? 's' : ''} tic${r.fillerTotal > 1 ? 's' : ''}`,
      text: `Surtout : ${r.fillers.slice(0, 3).map((f) => `« ${f.word} » ×${f.count}`).join(', ')}. Remplace-les par une petite pause silencieuse.`,
    })
  if (variant === 'trailer') {
    if (r.wpm <= 155 && (r.pauses ?? 0) >= 3)
      fb.push({ tone: 'great', title: 'Voix de bande-annonce', text: 'Posée, avec des silences entre les plans : on y est, au cinéma.' })
    else if (r.wpm > 170)
      fb.push({ tone: 'work', title: 'Trop pressée pour un trailer', text: 'Une bande-annonce prend son temps. Une phrase, un silence, une phrase. Laisse planer.' })
    else fb.push({ tone: 'good', title: 'Ajoute des silences', text: 'Entre le héros, le problème et le suspense, marque une vraie pause : c’est le « plan » suivant.' })
    if (r.durationSec < 18) fb.push({ tone: 'good', title: 'Un peu court', text: 'Prends tes 30 secondes : décris un détail qui donne envie.' })
  } else {
    if (r.wpm > 185) fb.push({ tone: 'work', title: 'Ça va très vite', text: 'Ton cerveau va plus vite que ta bouche ! Une pause à chaque idée laisse le temps à l’auditeur.' })
    else if (r.wpm >= 120) fb.push({ tone: 'great', title: 'Bon débit', text: 'On te suit facilement.' })
    if (r.durationSec < 30) fb.push({ tone: 'good', title: 'Un peu court', text: 'Essaie de développer chaque raison avec un exemple.' })
  }

  return (
    <div className="screen pitch">
      {header}
      <section className="results">
        <h2 className="topic-text topic-small center">{topic.prompt}</h2>
        <div className="metrics">
          <Metric label="Débit" value={r.wpm} unit=" mots/min" tone={r.wpm > 185 ? 'work' : r.wpm >= 120 ? 'great' : 'good'} />
          <Metric label="Idées dites" value={r.ideas.length ? `${said}/${r.ideas.length}` : '—'} sub={r.ideas.length ? (r.inOrder ? 'dans l’ordre' : 'ordre mélangé') : 'pas de plan'} tone={said === r.ideas.length && r.ideas.length ? 'great' : 'good'} />
          <Metric label="Mots tics" value={r.fillerTotal} tone={r.fillerTotal === 0 ? 'great' : r.fillerTotal <= 3 ? 'good' : 'work'} />
          <Metric label="Durée" value={formatTime(r.durationSec)} sub={r.pauses !== null ? `${r.pauses} pause${r.pauses > 1 ? 's' : ''}` : undefined} />
        </div>
        <Reward xp={result!.xp} totalXp={progress.xp} badges={result!.badges} />
        <FeedbackList items={fb} />
        {result!.audioUrl && <AudioReplay url={result!.audioUrl} />}
        <div className="actions">
          <button className="btn btn-ghost" onClick={() => restart(false)}>
            <Icon name="refresh" /> Même sujet
          </button>
          <button className="btn btn-primary" onClick={() => restart(true)}>
            Nouveau sujet <Icon name="arrow" />
          </button>
        </div>
      </section>
    </div>
  )
}
