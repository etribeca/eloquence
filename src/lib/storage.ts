// Progression enregistrée dans l'iPad (localStorage), jamais ailleurs.

export type SessionType = 'reading' | 'twister' | 'pitch' | 'vario' | 'mirror' | 'dub' | 'minute' | 'taboo' | 'trailer' | 'emotions'

export interface SessionRecord {
  id: string
  date: string // ISO
  type: SessionType
  refId: string
  title: string
  wpm: number | null
  clarity: number | null // 0..1
  pauses: number | null
  durationSec: number
  fillers?: number
  ideas?: { said: number; total: number; inOrder: boolean }
  /** Résumé court pour l'historique (« 5/7 vitesses », « ★★☆ »…). */
  detail?: string
  xp: number
}

export interface Settings {
  targetWpm: number
  showPacer: boolean
  audioAnalysis: boolean
  keepRecording: boolean
}

export interface Progress {
  version: 1
  name: string
  onboarded: boolean
  xp: number
  sessions: SessionRecord[]
  badges: Record<string, string>
  settings: Settings
}

const KEY = 'eloquence.v1'

export const DEFAULT_SETTINGS: Settings = {
  targetWpm: 140,
  showPacer: true,
  audioAnalysis: true,
  keepRecording: true,
}

export function emptyProgress(): Progress {
  return { version: 1, name: '', onboarded: false, xp: 0, sessions: [], badges: {}, settings: { ...DEFAULT_SETTINGS } }
}

export function loadProgress(): Progress {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return emptyProgress()
    const parsed = JSON.parse(raw) as Partial<Progress>
    return { ...emptyProgress(), ...parsed, settings: { ...DEFAULT_SETTINGS, ...parsed.settings } }
  } catch {
    return emptyProgress()
  }
}

export function saveProgress(p: Progress) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p))
  } catch {
    // Stockage plein ou bloqué : on continue sans sauvegarder.
  }
}

// --- Jours et série ---

export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function streak(sessions: SessionRecord[], today = new Date()): number {
  const days = new Set(sessions.map((s) => dayKey(new Date(s.date))))
  const cursor = new Date(today)
  // Si rien aujourd'hui, la série d'hier compte encore.
  if (!days.has(dayKey(cursor))) cursor.setDate(cursor.getDate() - 1)
  let n = 0
  while (days.has(dayKey(cursor))) {
    n++
    cursor.setDate(cursor.getDate() - 1)
  }
  return n
}

export function practicedToday(sessions: SessionRecord[]): boolean {
  const k = dayKey(new Date())
  return sessions.some((s) => dayKey(new Date(s.date)) === k)
}

// --- Niveaux ---

export const RANKS = [
  { xp: 0, name: 'Étincelle' },
  { xp: 120, name: 'Murmure' },
  { xp: 300, name: 'Voix claire' },
  { xp: 550, name: 'Conteuse' },
  { xp: 900, name: 'Oratrice' },
  { xp: 1350, name: 'Voix d’argent' },
  { xp: 1900, name: 'Voix d’or' },
  { xp: 2600, name: 'Légende' },
]

export function rankFor(xp: number) {
  let idx = 0
  RANKS.forEach((r, i) => {
    if (xp >= r.xp) idx = i
  })
  const cur = RANKS[idx]
  const next = RANKS[idx + 1]
  return {
    level: idx + 1,
    name: cur.name,
    next: next?.name ?? null,
    progress: next ? (xp - cur.xp) / (next.xp - cur.xp) : 1,
    toNext: next ? next.xp - xp : 0,
  }
}

// --- Badges ---

export interface BadgeDef {
  id: string
  name: string
  hint: string
  glyph: string
}

export const BADGES: BadgeDef[] = [
  { id: 'first', name: 'Premier pas', hint: 'Terminer une première séance', glyph: '✦' },
  { id: 'zen', name: 'Zen', hint: 'Lire un texte au débit idéal', glyph: '◐' },
  { id: 'crystal', name: 'Cristal', hint: 'Atteindre 95 % de clarté sur un texte', glyph: '◆' },
  { id: 'agile', name: 'Langue agile', hint: 'Réussir un virelangue à 100 %', glyph: '✺' },
  { id: 'architect', name: 'Architecte', hint: 'Dire toutes tes idées dans l’ordre pendant un pitch', glyph: '▲' },
  { id: 'notic', name: 'Zéro tic', hint: 'Parler 45 s sans « genre », « en fait », « du coup »…', glyph: '◯' },
  { id: 'breath', name: 'Grand souffle', hint: 'Faire au moins 6 vraies pauses dans une lecture', glyph: '≈' },
  { id: 'streak3', name: 'En feu', hint: 'S’entraîner 3 jours d’affilée', glyph: '▴' },
  { id: 'streak7', name: 'Inarrêtable', hint: 'S’entraîner 7 jours d’affilée', glyph: '★' },
  { id: 'explorer', name: 'Exploratrice', hint: 'Lire 5 textes différents', glyph: '✧' },
  { id: 'marathon', name: 'Marathon', hint: 'Faire 25 séances', glyph: '∞' },
  { id: 'gearbox', name: 'Boîte de vitesses', hint: 'Réussir toutes les vitesses d’un texte Vario Speed', glyph: '⚙' },
  { id: 'mirror', name: 'Face au miroir', hint: 'Parler une minute librement sans tunnel', glyph: '◎' },
  { id: 'dubber', name: 'Doubleuse', hint: 'Être synchro sur toutes tes répliques d’une scène', glyph: '▶' },
  { id: 'minute', name: 'Une minute pile', hint: 'Tenir 60 secondes sans aucune faute', glyph: '◷' },
  { id: 'velvet', name: 'Langue de velours', hint: 'Trois cartes Mot interdit sans un seul buzz', glyph: '✕' },
  { id: 'teaser', name: 'Suspense', hint: 'Une bande-annonce avec les trois temps dans l’ordre', glyph: '▣' },
  { id: 'chameleon', name: 'Caméléon', hint: 'Réussir les quatre émotions sur une même réplique', glyph: '◈' },
]

export function badgeById(id: string): BadgeDef | undefined {
  return BADGES.find((b) => b.id === id)
}

export function inTargetZone(wpm: number, target: number): boolean {
  return wpm >= target - 20 && wpm <= target + 18
}

/**
 * Ajoute une séance, attribue l'XP et renvoie les nouveaux badges.
 * `extra` : badges propres à un jeu, décidés par l'écran du jeu.
 */
export function recordSession(p: Progress, s: SessionRecord, extra: string[] = []): { progress: Progress; newBadges: BadgeDef[] } {
  const sessions = [...p.sessions, s]
  const badges = { ...p.badges }
  const earned: string[] = []
  const give = (id: string, cond: boolean) => {
    if (cond && !badges[id]) {
      badges[id] = s.date
      earned.push(id)
    }
  }
  const target = p.settings.targetWpm
  give('first', true)
  give('zen', s.type === 'reading' && s.wpm !== null && inTargetZone(s.wpm, target))
  give('crystal', s.type === 'reading' && (s.clarity ?? 0) >= 0.95)
  give('agile', s.type === 'twister' && (s.clarity ?? 0) >= 0.999)
  give('architect', s.type === 'pitch' && !!s.ideas && s.ideas.total >= 2 && s.ideas.said === s.ideas.total && s.ideas.inOrder)
  give('notic', s.type === 'pitch' && s.durationSec >= 45 && s.fillers === 0)
  give('breath', s.type === 'reading' && (s.pauses ?? 0) >= 6)
  const st = streak(sessions)
  give('streak3', st >= 3)
  give('streak7', st >= 7)
  give('explorer', new Set(sessions.filter((x) => x.type === 'reading').map((x) => x.refId)).size >= 5)
  give('marathon', sessions.length >= 25)
  extra.forEach((id) => give(id, !!badgeById(id)))

  const bonus = earned.length * 25
  const progress = { ...p, sessions, badges, xp: p.xp + s.xp + bonus }
  saveProgress(progress)
  return { progress, newBadges: earned.map((id) => badgeById(id)!).filter(Boolean) }
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
}
