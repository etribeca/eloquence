import { useEffect, useMemo, useRef, useState } from 'react'
import { tabooStars, wordsSaid } from '../lib/games.ts'
import { recordSession, uid, type BadgeDef, type Progress } from '../lib/storage.ts'
import { normalizeWords } from '../lib/text.ts'
import { useRecorder } from '../lib/useRecorder.ts'
import { TABOO_CARDS, type TabooCard } from '../data/taboo.ts'
import { Icon, RecordButton, Ring, TopBar } from './ui.tsx'
import { Reward, Stars, beep, primeBeep } from './shared.tsx'

interface Props {
  progress: Progress
  onProgress: (p: Progress) => void
  onBack: () => void
}

const ROUND = 3
const CARD_SEC = 30

const THEME: Record<TabooCard['theme'], string> = {
  manga: 'Manga',
  kdrama: 'K-drama',
  quotidien: 'Quotidien',
  fantasy: 'Fantasy',
  ecole: 'École',
  nourriture: 'Nourriture',
}

interface CardResult {
  card: TabooCard
  buzzed: string[]
  clues: string[]
  words: number
  stars: number
}

function deal(n: number, exclude: string[] = []): TabooCard[] {
  const pool = TABOO_CARDS.filter((c) => !exclude.includes(c.id))
  const out: TabooCard[] = []
  while (out.length < n && pool.length) {
    const k = Math.floor(Math.random() * pool.length)
    out.push(pool.splice(k, 1)[0])
  }
  return out
}

export function Taboo({ progress, onProgress, onBack }: Props) {
  const [cards, setCards] = useState<TabooCard[]>(() => deal(ROUND))
  const [idx, setIdx] = useState(0)
  const [done, setDone] = useState<CardResult[]>([])
  const [summary, setSummary] = useState<{ xp: number; badges: BadgeDef[] } | null>(null)
  const rec = useRecorder({ audio: progress.settings.audioAnalysis, record: false, countdown: 2 })
  const recording = rec.phase === 'recording'
  const card = cards[idx]
  const last = done.length > idx ? done[idx] : null

  const heard = useMemo(() => normalizeWords(rec.transcript), [rec.transcript])
  const banned = useMemo(() => [card.word, ...card.forbidden], [card])
  const buzzedLive = useMemo(() => (recording ? wordsSaid(banned, heard) : []), [recording, banned, heard])
  const cluesLive = useMemo(() => (recording ? wordsSaid(card.clues, heard) : []), [recording, card, heard])
  const buzzCount = useRef(0)
  const [flash, setFlash] = useState<string | null>(null)

  useEffect(() => {
    if (rec.phase === 'countdown') buzzCount.current = 0
  }, [rec.phase])
  useEffect(() => {
    if (buzzedLive.length > buzzCount.current) {
      buzzCount.current = buzzedLive.length
      beep('buzz')
      setFlash(buzzedLive[buzzedLive.length - 1])
      const t = setTimeout(() => setFlash(null), 1200)
      return () => clearTimeout(t)
    }
  }, [buzzedLive])
  useEffect(() => {
    if (recording && rec.elapsed >= CARD_SEC) void handleStop()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rec.elapsed, recording])

  async function handleStop() {
    const out = await rec.stop()
    if (!out) return
    if (!out.recognition) {
      rec.setError('Ce jeu a besoin de la dictée de Safari pour repérer les mots interdits.')
      return
    }
    const words = normalizeWords(out.transcript)
    const buzzed = wordsSaid(banned, words)
    const clues = wordsSaid(card.clues, words)
    const res: CardResult = { card, buzzed, clues, words: words.length, stars: tabooStars(buzzed.length, clues.length, words.length) }
    const list = [...done.slice(0, idx), res]
    setDone(list)
    if (list.length === ROUND) finish(list)
  }

  function finish(list: CardResult[]) {
    const stars = list.reduce((a, r) => a + r.stars, 0)
    const xp = 10 + stars * 5
    const clean = list.every((r) => r.buzzed.length === 0 && r.words >= 8)
    const { progress: next, newBadges } = recordSession(
      progress,
      {
        id: uid(),
        date: new Date().toISOString(),
        type: 'taboo',
        refId: list.map((r) => r.card.id).join(','),
        title: list.map((r) => r.card.word).join(', '),
        wpm: null,
        clarity: null,
        pauses: null,
        durationSec: ROUND * CARD_SEC,
        detail: `${stars}/${ROUND * 3} ★`,
        xp,
      },
      clean ? ['velvet'] : [],
    )
    onProgress(next)
    setSummary({ xp, badges: newBadges })
  }

  function newRound() {
    setCards(deal(ROUND, cards.map((c) => c.id)))
    setIdx(0)
    setDone([])
    setSummary(null)
  }

  function swap() {
    const [fresh] = deal(1, cards.map((c) => c.id))
    if (fresh) setCards(cards.map((c, k) => (k === idx ? fresh : c)))
  }

  const header = (
    <TopBar
      onBack={() => {
        rec.cancel()
        onBack()
      }}
      title="Mot interdit"
      right={<span className="round-count">{Math.min(idx + 1, ROUND)}/{ROUND}</span>}
    />
  )

  if (summary) {
    const total = done.reduce((a, r) => a + r.stars, 0)
    return (
      <div className="screen taboo">
        {header}
        <section className="results">
          <div className="minute-score">
            <Stars n={total} max={ROUND * 3} size="lg" />
            <p className="minute-verdict">{total >= 8 ? 'Langue de velours : tu contournes les mots comme une pro.' : total >= 5 ? 'Belle manche ! Les mots interdits rôdent encore.' : 'Pas facile ! Décris à quoi ça sert, où on le trouve, à quoi ça ressemble.'}</p>
          </div>
          <div className="taboo-recap">
            {done.map((r) => (
              <div key={r.card.id} className="card taboo-mini">
                <div className="card-head">
                  <h3>{r.card.word}</h3>
                  <Stars n={r.stars} />
                </div>
                <p className="hint">
                  {r.buzzed.length ? `Buzz : ${r.buzzed.join(', ')}` : 'Aucun buzz'} · {r.clues.length} indice{r.clues.length > 1 ? 's' : ''}
                </p>
              </div>
            ))}
          </div>
          <Reward xp={summary.xp} totalXp={progress.xp} badges={summary.badges} />
          <div className="actions">
            <button className="btn btn-primary" onClick={newRound}>
              Nouvelle manche <Icon name="arrow" />
            </button>
          </div>
        </section>
      </div>
    )
  }

  return (
    <div className="screen taboo">
      {header}
      <div className={`taboo-card ${flash ? 'is-buzz' : ''}`}>
        <span className="chip chip-small">{THEME[card.theme]}</span>
        <h2 className="taboo-word">{card.word}</h2>
        <ul className="taboo-banned">
          {card.forbidden.map((f) => (
            <li key={f} className={(recording ? buzzedLive : last?.buzzed ?? []).includes(f) ? 'is-said' : ''}>{f}</li>
          ))}
        </ul>
        {flash && <span className="buzz-flash">BUZZ ! « {flash} »</span>}
      </div>

      {last && !recording ? (
        <section className="card taboo-result">
          <div className="card-head">
            <h3>{last.buzzed.length ? `${last.buzzed.length} buzz` : 'Aucun buzz !'}</h3>
            <Stars n={last.stars} />
          </div>
          <p className="hint">Les indices qui aidaient à deviner (ceux que tu as dits sont allumés) :</p>
          <div className="word-chips">
            {card.clues.map((c) => (
              <span key={c} className={`chip ${last.clues.includes(c) ? 'chip-on' : ''}`}>{c}</span>
            ))}
          </div>
          {last.words < 8 && <p className="warn">Trop court : décris le mot pendant les 30 secondes.</p>}
          <div className="actions">
            <button className="btn btn-ghost btn-small" onClick={() => setDone(done.slice(0, idx))}>
              <Icon name="refresh" size={18} /> Rejouer la carte
            </button>
            {idx + 1 < ROUND && (
              <button className="btn btn-primary" onClick={() => setIdx(idx + 1)}>
                Carte suivante <Icon name="arrow" />
              </button>
            )}
          </div>
        </section>
      ) : (
        <>
          <div className="talk-center taboo-live">
            <Ring value={recording ? 1 - rec.elapsed / CARD_SEC : 1} size={120} tone={recording && rec.elapsed > CARD_SEC - 8 ? 'gold' : 'cyan'}>
              <b>{recording ? Math.ceil(CARD_SEC - rec.elapsed) : CARD_SEC}</b>
              <small>s</small>
            </Ring>
            {recording && (
              <div className="clue-meter">
                <b>{cluesLive.length}</b>
                <span>indice{cluesLive.length > 1 ? 's' : ''} donné{cluesLive.length > 1 ? 's' : ''}</span>
              </div>
            )}
          </div>
          {rec.phase === 'idle' && (
            <p className="intro center">Fais deviner le mot à quelqu’un d’imaginaire, sans dire ni lui, ni les mots barrés. Trente secondes.</p>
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
              label="Touche pour décrire"
            />
            {rec.phase === 'idle' && (
              <button className="btn btn-ghost btn-small" onClick={swap}>
                Autre carte
              </button>
            )}
          </footer>
        </>
      )}
      {rec.error && (
        <div className="toast" role="alert" onClick={() => rec.setError(null)}>
          {rec.error}
        </div>
      )}
    </div>
  )
}
