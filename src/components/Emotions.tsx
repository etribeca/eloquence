import { useEffect, useMemo, useRef, useState } from 'react'
import { align } from '../lib/align.ts'
import { speakingSeconds } from '../lib/analysis.ts'
import { judgeTake, takeFrom, xpForEmotions, type EmotionKey, type Take, type Verdict } from '../lib/games.ts'
import { recordSession, uid, type BadgeDef, type Progress } from '../lib/storage.ts'
import { expectedTokens, normalizeWords, parseText } from '../lib/text.ts'
import { useRecorder } from '../lib/useRecorder.ts'
import { EMOTION_LINES } from '../data/emotions.ts'
import { Icon, RecordButton, TopBar, pct } from './ui.tsx'
import { Reward, TextView } from './shared.tsx'

interface Props {
  progress: Progress
  onProgress: (p: Progress) => void
  onBack: () => void
}

const EMOTIONS: { key: EmotionKey; label: string; tip: string }[] = [
  { key: 'neutre', label: 'Neutre', tip: 'Ta voix de tous les jours, comme pour donner l’heure. Elle sert de référence.' },
  { key: 'joie', label: 'Joie', tip: 'Souris pour de vrai en parlant : ta voix va monter toute seule.' },
  { key: 'colere', label: 'Colère', tip: 'Plus fort, plus dur. Cogne les consonnes, sans hurler dans le micro.' },
  { key: 'tristesse', label: 'Tristesse', tip: 'Ralentis, baisse la voix, laisse la fin de phrase tomber.' },
  { key: 'chuchote', label: 'Chuchoté', tip: 'Souffle les mots sans faire vibrer ta gorge, mais articule.' },
]

interface Done {
  take: Take
  verdict: Verdict
  audioUrl: string | null
}

const randomLine = (exclude?: string) => {
  const pool = EMOTION_LINES.filter((l) => l.id !== exclude)
  return pool[Math.floor(Math.random() * pool.length)]
}

export function Emotions({ progress, onProgress, onBack }: Props) {
  const [line, setLine] = useState(() => randomLine())
  const [takes, setTakes] = useState<Done[]>([])
  const [reward, setReward] = useState<{ xp: number; badges: BadgeDef[] } | null>(null)
  const words = useMemo(() => parseText(line.text), [line])
  const expected = useMemo(() => expectedTokens(words), [words])
  const rec = useRecorder({ audio: true, record: true, raw: true, countdown: 2 })
  const recording = rec.phase === 'recording'
  const step = Math.min(takes.length, EMOTIONS.length - 1)
  const emo = EMOTIONS[step]
  const urls = useRef<string[]>([])
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), [])

  const live = useMemo(() => (recording && rec.transcript ? align(words, expected, normalizeWords(rec.transcript)) : null), [recording, rec.transcript, words, expected])
  useEffect(() => {
    if (!live || live.position < words.length - 1) return
    const t = setTimeout(() => void handleStop(), 800)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live?.position])
  useEffect(() => {
    // Arrêt quand la voix s'est tue (utile si la dictée ne suit pas, en chuchotant par exemple).
    const quiet = rec.silence()
    if (recording && (rec.elapsed > 12 || (rec.elapsed > 1.5 && quiet !== null && quiet > 1500))) void handleStop()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rec.elapsed, recording])

  async function handleStop() {
    const out = await rec.stop()
    if (!out) return
    if (!out.frames.length) {
      rec.setError('Ce jeu a besoin du micro pour mesurer ta voix. Autorise-le dans Safari.')
      return
    }
    const a = align(words, expected, normalizeWords(out.transcript))
    const clarity = out.recognition ? (a.position >= 0 ? (a.clarity * a.wordsRead) / words.length : 0) : 1
    const take = takeFrom(out.frames, speakingSeconds(out.timing), clarity)
    if (take.db === null && emo.key !== 'chuchote') {
      rec.setError('Je ne t’ai pas entendue. Rapproche-toi du micro.')
      return
    }
    if (out.audioUrl) urls.current.push(out.audioUrl)
    const neutral = emo.key === 'neutre' ? null : takes[0]?.take ?? null
    const verdict = judgeTake(emo.key, take, neutral)
    const list = [...takes.slice(0, step), { take, verdict, audioUrl: out.audioUrl }]
    setTakes(list)
    if (list.length === EMOTIONS.length) finish(list)
  }

  function finish(list: Done[]) {
    const hits = list.slice(1).filter((d) => d.verdict.ok).length
    const xp = xpForEmotions(hits)
    const { progress: next, newBadges } = recordSession(
      progress,
      {
        id: uid(),
        date: new Date().toISOString(),
        type: 'emotions',
        refId: line.id,
        title: line.text,
        wpm: null,
        clarity: list.reduce((s, d) => s + d.take.clarity, 0) / list.length,
        pauses: null,
        durationSec: Math.round(list.reduce((s, d) => s + d.take.seconds, 0)),
        detail: `${hits}/4 émotions`,
        xp,
      },
      hits === 4 ? ['chameleon'] : [],
    )
    onProgress(next)
    setReward({ xp, badges: newBadges })
  }

  function restart(fresh: boolean) {
    if (fresh) setLine(randomLine(line.id))
    setTakes([])
    setReward(null)
  }

  const lastDone = takes.length > 0 && rec.phase === 'idle' ? takes[takes.length - 1] : null
  const allDone = takes.length === EMOTIONS.length
  const hits = takes.slice(1).filter((d) => d.verdict.ok).length

  return (
    <div className="screen emotions">
      <TopBar
        onBack={() => {
          rec.cancel()
          onBack()
        }}
        title="Une réplique, cinq émotions"
      />
      <div className="tries tries-5">
        {EMOTIONS.map((e, i) => {
          const d = takes[i]
          return (
            <div key={e.key} className={`try ${i === takes.length && !allDone ? 'try-now' : ''} ${d ? 'try-done' : ''}`}>
              <span className="try-num">{i + 1}</span>
              <span className="try-name">{e.label}</span>
              {d && i > 0 && <span className={`try-mark ${d.verdict.ok ? 'ok' : d.verdict.ok === false ? 'no' : ''}`}>{d.verdict.ok ? '✓' : d.verdict.ok === false ? '✗' : '·'}</span>}
            </div>
          )
        })}
      </div>

      <div className="twister-stage">
        <TextView words={words} size="xl" mode={recording ? 'live' : 'preview'} position={live?.position ?? -1} />
        {!allDone && !recording && (
          <p className="emo-tip">
            <b>{emo.label}.</b> {emo.tip}
          </p>
        )}
        {lastDone && !allDone && takes.length > 1 && (
          <p className={`emo-verdict ${lastDone.verdict.ok ? 'ok' : 'no'}`}>{lastDone.verdict.text}</p>
        )}
      </div>

      {allDone ? (
        <section className="results">
          <div className="card">
            <div className="card-head">
              <h3>Ta voix, émotion par émotion</h3>
              <span className="hint">comparée à ta voix neutre</span>
            </div>
            <table className="emo-table">
              <thead>
                <tr><th>Émotion</th><th>Volume</th><th>Hauteur</th><th>Vitesse</th><th>Clarté</th><th /></tr>
              </thead>
              <tbody>
                {takes.map((d, i) => (
                  <tr key={i}>
                    <td>
                      <b>{EMOTIONS[i].label}</b> {i > 0 && <span className={`try-mark ${d.verdict.ok ? 'ok' : 'no'}`}>{d.verdict.ok ? '✓' : '✗'}</span>}
                    </td>
                    <td>{i === 0 ? 'réf.' : delta(d.verdict.loud, ' dB')}</td>
                    <td>{i === 0 ? (d.take.pitch !== null ? `${Math.round(100 * Math.pow(2, d.take.pitch / 12))} Hz` : '—') : delta(d.verdict.pitch, ' ton', 0.5)}</td>
                    <td>{i === 0 ? `${d.take.seconds.toFixed(1).replace('.', ',')} s` : d.verdict.speed !== null ? `×${d.verdict.speed.toFixed(2).replace('.', ',')}` : '—'}</td>
                    <td>{pct(d.take.clarity)}</td>
                    <td>{d.audioUrl && <PlayButton url={d.audioUrl} />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="hint">Volume en décibels, hauteur en tons (+ = plus aigu), vitesse : ×1,20 = 20 % plus rapide.</p>
          </div>
          <Reward xp={reward?.xp ?? 0} totalXp={progress.xp} badges={reward?.badges ?? []} />
          <p className="center emo-summary">{hits === 4 ? 'Caméléon ! Quatre émotions, quatre voix différentes.' : `${hits} émotion${hits > 1 ? 's' : ''} sur 4 bien marquée${hits > 1 ? 's' : ''}. Exagère encore : au micro, ce qui te semble trop est souvent juste.`}</p>
          <div className="actions">
            <button className="btn btn-ghost" onClick={() => restart(false)}>
              <Icon name="refresh" /> Même réplique
            </button>
            <button className="btn btn-primary" onClick={() => restart(true)}>
              Nouvelle réplique <Icon name="arrow" />
            </button>
          </div>
        </section>
      ) : (
        <footer className="dock dock-center">
          <RecordButton phase={rec.phase} count={rec.count} level={rec.level} onStart={rec.start} onStop={() => void handleStop()} label={`Touche pour dire : ${emo.label.toLowerCase()}`} />
          {rec.phase === 'idle' && (
            <div className="actions">
              {takes.length > 0 && (
                <button className="btn btn-ghost btn-small" onClick={() => setTakes(takes.slice(0, -1))}>
                  <Icon name="refresh" size={18} /> Refaire « {EMOTIONS[takes.length - 1].label} »
                </button>
              )}
              {takes.length === 0 && (
                <button className="btn btn-ghost btn-small" onClick={() => setLine(randomLine(line.id))}>
                  Autre réplique
                </button>
              )}
            </div>
          )}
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

function delta(v: number | null, unit: string, scale = 1): string {
  if (v === null) return '—'
  const x = v * scale
  const r = Math.abs(x) < 0.05 ? 0 : x
  return `${r > 0 ? '+' : ''}${r.toFixed(1).replace('.', ',')}${unit}`
}

function PlayButton({ url }: { url: string }) {
  const a = useRef<HTMLAudioElement | null>(null)
  const [on, setOn] = useState(false)
  return (
    <button
      className="icon-btn icon-btn-small"
      aria-label={on ? 'Arrêter' : 'Écouter'}
      onClick={() => {
        if (!a.current) {
          a.current = new Audio(url)
          a.current.onended = () => setOn(false)
        }
        if (on) {
          a.current.pause()
          a.current.currentTime = 0
          setOn(false)
        } else {
          void a.current.play()
          setOn(true)
        }
      }}
    >
      <Icon name={on ? 'pause' : 'play'} size={16} />
    </button>
  )
}
