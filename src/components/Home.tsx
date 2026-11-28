import { TEXTS, UNIVERSES } from '../data/texts.ts'
import { TWISTERS } from '../data/twisters.ts'
import { dayKey, inTargetZone, practicedToday, rankFor, streak, type Progress } from '../lib/storage.ts'
import { Icon, LevelDots } from './ui.tsx'

export type Go = (screen: Screen) => void
export type Screen =
  | { name: 'onboarding' }
  | { name: 'home' }
  | { name: 'library' }
  | { name: 'reading'; id: string }
  | { name: 'twisters' }
  | { name: 'pitch' }
  | { name: 'progress' }
  | { name: 'settings' }

function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return Math.abs(h)
}

const TIPS = [
  'Avant de parler, demande-toi : quelle est LA phrase que je veux qu’on retienne ?',
  'Une pause de deux secondes te paraît longue. Pour celui qui écoute, elle est naturelle.',
  'Quand tu sens que tu accélères, pose bien la dernière syllabe de ta phrase.',
  'Les consonnes de fin (t, d, r) disparaissent vite : fais-les exister.',
  'Respire par le ventre avant de commencer : les mots sortent plus calmement.',
  'La structure magique : une idée, deux raisons, une conclusion.',
  'Remplace « euh » par un silence : tu sembleras plus sûre de toi.',
  'Deux minutes par jour valent mieux qu’une heure le dimanche.',
  'Sourire en parlant rend la voix plus claire. Essaie !',
  'Pense à la fin de ta phrase avant de la commencer.',
]

export function dailyText(date = new Date()) {
  return TEXTS[hash(dayKey(date)) % TEXTS.length]
}

export function Home({ progress, go }: { progress: Progress; go: Go }) {
  const rank = rankFor(progress.xp)
  const st = streak(progress.sessions)
  const today = practicedToday(progress.sessions)
  const daily = dailyText()
  const dailyDone = progress.sessions.some(
    (s) => s.refId === daily.id && dayKey(new Date(s.date)) === dayKey(new Date()) && s.wpm !== null && inTargetZone(s.wpm, progress.settings.targetWpm),
  )
  const twister = TWISTERS[hash('tw' + dayKey(new Date())) % TWISTERS.length]
  const uni = UNIVERSES[daily.universe]

  return (
    <div className="screen home">
      <header className="home-head">
        <div>
          <p className="eyebrow">Eloquence</p>
          <h1>{progress.name ? `Salut, ${progress.name}` : 'Salut !'}</h1>
        </div>
        <div className="home-head-actions">
          <button className="icon-btn" onClick={() => go({ name: 'progress' })} aria-label="Ma progression">
            <Icon name="chart" />
          </button>
          <button className="icon-btn" onClick={() => go({ name: 'settings' })} aria-label="Réglages">
            <Icon name="gear" />
          </button>
        </div>
      </header>

      <section className="status-row">
        <div className="rank-card">
          <div className="rank-top">
            <span className="rank-level">Niv. {rank.level}</span>
            <span className="rank-name">{rank.name}</span>
          </div>
          <div className="bar">
            <i style={{ width: `${rank.progress * 100}%` }} />
          </div>
          <small>{rank.next ? `${rank.toNext} XP avant « ${rank.next} »` : 'Rang maximum atteint !'}</small>
        </div>
        <div className={`streak-card ${today ? 'is-lit' : ''}`}>
          <Icon name="flame" size={30} />
          <div>
            <b>{st}</b>
            <span>{st > 1 ? 'jours d’affilée' : 'jour d’affilée'}</span>
            <small>{today ? 'Fait aujourd’hui ✓' : st ? 'Entraîne-toi pour continuer' : 'Commence ta série'}</small>
          </div>
        </div>
      </section>

      <button className="daily" style={{ ['--hue' as string]: uni.hue }} onClick={() => go({ name: 'reading', id: daily.id })}>
        <span className="daily-tag">{dailyDone ? 'Défi du jour réussi ✓' : 'Défi du jour'}</span>
        <span className="daily-title">{daily.title}</span>
        <span className="daily-sub">Lis-le dans la zone idéale de débit · {uni.label}</span>
        <span className="daily-go">
          <Icon name="arrow" />
        </span>
      </button>

      <section className="modes">
        <button className="mode mode-read" onClick={() => go({ name: 'library' })}>
          <span className="mode-icon"><Icon name="book" size={28} /></span>
          <span className="mode-name">Lecture rythmée</span>
          <span className="mode-desc">Lis des scènes à voix haute avec le guide lumineux. Débit, clarté, pauses.</span>
        </button>
        <button className="mode mode-twist" onClick={() => go({ name: 'twisters' })}>
          <span className="mode-icon"><Icon name="tongue" size={28} /></span>
          <span className="mode-name">Virelangues</span>
          <span className="mode-desc">« {twister.text} »</span>
        </button>
        <button className="mode mode-pitch" onClick={() => go({ name: 'pitch' })}>
          <span className="mode-icon"><Icon name="bulb" size={28} /></span>
          <span className="mode-name">Le Pitch</span>
          <span className="mode-desc">Un sujet, une minute pour préparer, une minute pour convaincre.</span>
        </button>
      </section>

      <aside className="tip">
        <span className="tip-label">Conseil du coach</span>
        <p>{TIPS[hash('tip' + dayKey(new Date())) % TIPS.length]}</p>
      </aside>
    </div>
  )
}

export function Library({ progress, go }: { progress: Progress; go: Go }) {
  const bestFor = (id: string) => {
    const list = progress.sessions.filter((s) => s.type === 'reading' && s.refId === id)
    if (!list.length) return null
    return {
      clarity: Math.max(...list.map((s) => s.clarity ?? 0)),
      zen: list.some((s) => s.wpm !== null && inTargetZone(s.wpm, progress.settings.targetWpm)),
    }
  }
  return (
    <div className="screen">
      <header className="topbar">
        <button className="icon-btn" onClick={() => go({ name: 'home' })} aria-label="Retour">
          <Icon name="back" />
        </button>
        <div className="topbar-title">Lecture rythmée</div>
        <span />
      </header>
      <p className="intro center">Commence par les textes à un point, puis monte en difficulté.</p>
      <div className="library">
        {[...TEXTS].sort((a, b) => a.level - b.level).map((t) => {
          const u = UNIVERSES[t.universe]
          const best = bestFor(t.id)
          return (
            <button key={t.id} className="text-card" style={{ ['--hue' as string]: u.hue }} onClick={() => go({ name: 'reading', id: t.id })}>
              <span className="text-card-top">
                <span className="uni">{u.label}</span>
                <LevelDots level={t.level} />
              </span>
              <span className="text-card-title">{t.title}</span>
              <span className="text-card-focus">{t.focus}</span>
              {best && (
                <span className="text-card-best">
                  {best.clarity > 0 && <span>Clarté {Math.round(best.clarity * 100)} %</span>}
                  {best.zen && <span className="zen">◐ Zen</span>}
                </span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
