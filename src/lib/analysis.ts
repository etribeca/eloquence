import { align, type Alignment } from './align.ts'
import type { VoiceStats } from './audio.ts'
import { expectedTokens, normalizeWords, similarity, stripAccents, type Word } from './text.ts'
import { FILLERS } from '../data/topics.ts'

export interface Timing {
  /** Début officiel (« Go »), fin (appui sur Stop), en ms. */
  startedAt: number
  stoppedAt: number
  /** Premier et dernier résultat de dictée (0 si aucun). */
  firstResultAt: number
  lastResultAt: number
  voice: VoiceStats | null
}

/** Temps de parole réel en secondes, du premier au dernier mot. */
export function speakingSeconds(t: Timing): number {
  if (t.voice && t.voice.lastVoiceAt > t.voice.firstVoiceAt) {
    return Math.max(1, (t.voice.lastVoiceAt - t.voice.firstVoiceAt) / 1000)
  }
  if (t.firstResultAt && t.lastResultAt > t.firstResultAt) {
    // La dictée renvoie le premier mot avec un petit retard.
    const start = Math.max(t.startedAt, t.firstResultAt - 900)
    return Math.max(1, (t.lastResultAt - start) / 1000)
  }
  return Math.max(1, (t.stoppedAt - t.startedAt) / 1000)
}

export function countPauses(t: Timing): number | null {
  if (!t.voice) return null
  return t.voice.pauses.filter((p) => p >= 450 && p <= 4000).length
}

export interface ReadingResult {
  alignment: Alignment
  wpm: number
  clarity: number | null
  pauses: number | null
  durationSec: number
  wordsRead: number
  totalWords: number
}

export function analyzeReading(words: Word[], transcript: string, t: Timing, recognition: boolean): ReadingResult {
  const heard = normalizeWords(transcript)
  const alignment = align(words, expectedTokens(words), heard)
  const durationSec = speakingSeconds(t)
  // Sans dictée, on suppose que tout le texte a été lu.
  const wordsRead = recognition ? Math.max(alignment.wordsRead, 0) : words.length
  return {
    alignment,
    wpm: Math.round(wordsRead / (durationSec / 60)),
    clarity: recognition ? alignment.clarity : null,
    pauses: countPauses(t),
    durationSec,
    wordsRead,
    totalWords: words.length,
  }
}

export interface PitchResult {
  wpm: number
  wordCount: number
  durationSec: number
  pauses: number | null
  longBlanks: number
  fillers: { word: string; count: number }[]
  fillerTotal: number
  ideas: { label: string; keyword: string; said: boolean }[]
  inOrder: boolean
}

export function countFillers(transcript: string) {
  let text = ' ' + stripAccents(transcript.toLowerCase()).replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ') + ' '
  const found: { word: string; count: number }[] = []
  // Les expressions les plus longues d'abord, pour ne pas compter deux fois « enfin bref ».
  for (const f of [...FILLERS].sort((a, b) => b.length - a.length)) {
    const needle = ' ' + stripAccents(f) + ' '
    let count = 0
    let idx = text.indexOf(needle)
    while (idx !== -1) {
      count++
      text = text.slice(0, idx) + ' ' + text.slice(idx + needle.length - 1)
      idx = text.indexOf(needle)
    }
    if (count) found.push({ word: f, count })
  }
  return found.sort((a, b) => b.count - a.count)
}

const STOP = new Set(['le', 'la', 'les', 'un', 'une', 'des', 'de', 'du', 'et', 'ou', 'a', 'à', 'en', 'pour', 'que', 'qui', 'mon', 'ma', 'mes', 'ton', 'ta', 'tes', 'est', 'c'])

/**
 * Cherche un mot-clé dans la transcription à partir de la position `from`.
 * Renvoie la position du premier mot trouvé, ou -1.
 */
export function findKeyword(keyword: string, heard: string[], from = 0): number {
  const kws = normalizeWords(keyword).filter((w) => !STOP.has(w))
  if (!kws.length) return -1
  let first = -1
  let hits = 0
  for (const kw of kws) {
    let idx = -1
    for (let k = from; k < heard.length; k++) {
      if (similarity(kw, heard[k]) >= 0.75) {
        idx = k
        break
      }
    }
    if (idx >= 0) {
      hits++
      if (first === -1 || idx < first) first = idx
    }
  }
  // Mot-clé court : tous les mots ; plus long : au moins les deux tiers.
  const needed = kws.length <= 2 ? kws.length : Math.ceil((kws.length * 2) / 3)
  return hits >= needed ? first : -1
}

export function analyzePitch(transcript: string, t: Timing, plan: { label: string; keyword: string }[]): PitchResult {
  const heard = normalizeWords(transcript)
  const durationSec = speakingSeconds(t)
  const fillers = countFillers(transcript)
  const filled = plan.filter((p) => p.keyword.trim())
  const positions = filled.map((p) => findKeyword(p.keyword, heard))
  // Ordre : chaque idée doit apparaître après la précédente.
  let cursor = 0
  let inOrder = true
  for (const p of filled) {
    const pos = findKeyword(p.keyword, heard, cursor)
    if (pos < 0) {
      inOrder = false
      break
    }
    cursor = pos + 1
  }
  return {
    wpm: Math.round(heard.length / (durationSec / 60)),
    wordCount: heard.length,
    durationSec,
    pauses: countPauses(t),
    longBlanks: t.voice ? t.voice.pauses.filter((p) => p > 4000).length : 0,
    fillers,
    fillerTotal: fillers.reduce((a, f) => a + f.count, 0),
    ideas: filled.map((p, i) => ({ ...p, said: positions[i] >= 0 })),
    inOrder: inOrder && positions.every((p) => p >= 0),
  }
}

// --- Messages ---

export type Tone = 'great' | 'good' | 'work'

export interface Feedback {
  tone: Tone
  title: string
  text: string
}

export function speedFeedback(wpm: number, target: number): Feedback {
  if (wpm > target + 45)
    return { tone: 'work', title: 'Mode TGV', text: 'Tu files ! Essaie de rester juste derrière le guide lumineux, et respire à chaque petit trait.' }
  if (wpm > target + 18)
    return { tone: 'good', title: 'Un poil rapide', text: 'Tu y es presque. Appuie un peu plus sur les pauses de fin de phrase.' }
  if (wpm >= target - 20)
    return { tone: 'great', title: 'Débit parfait', text: 'C’est exactement le rythme qui donne envie d’écouter. Bravo.' }
  if (wpm >= target - 45)
    return { tone: 'good', title: 'Tout en douceur', text: 'Très posé ! Tu peux te permettre d’accélérer légèrement.' }
  return { tone: 'good', title: 'Très lent', text: 'Tu as pris ton temps, c’est bien. La prochaine fois, laisse les mots s’enchaîner un peu plus.' }
}

export function clarityFeedback(clarity: number): Feedback {
  if (clarity >= 0.95) return { tone: 'great', title: 'Cristalline', text: 'Presque chaque mot a été compris du premier coup.' }
  if (clarity >= 0.85) return { tone: 'great', title: 'Très claire', text: 'Quelques mots ont accroché : touche-les pour les réécouter.' }
  if (clarity >= 0.7) return { tone: 'good', title: 'Plutôt claire', text: 'Les fins de mots disparaissent parfois. Ralentir aide beaucoup à articuler.' }
  return { tone: 'work', title: 'À articuler', text: 'Beaucoup de mots se sont mélangés. Essaie plus lentement, en exagérant les consonnes.' }
}

export function pauseFeedback(pauses: number, breaths: number): Feedback {
  const ratio = breaths ? pauses / breaths : 1
  if (ratio >= 0.7) return { tone: 'great', title: 'Belles respirations', text: 'Tes pauses aèrent le texte, on suit sans effort.' }
  if (ratio >= 0.35) return { tone: 'good', title: 'Quelques pauses', text: 'Ajoute un vrai silence à chaque trait « souffle » du texte.' }
  return { tone: 'work', title: 'D’une traite', text: 'Tu enchaînes presque sans respirer. Les pauses sont tes alliées !' }
}

export function xpForReading(r: ReadingResult, target: number): number {
  let xp = 20
  if (r.wpm >= target - 20 && r.wpm <= target + 18) xp += 20
  if (r.clarity !== null) xp += Math.round(r.clarity * 20)
  if (r.wordsRead >= r.totalWords * 0.9) xp += 10
  return xp
}

export function xpForPitch(r: PitchResult): number {
  let xp = 20
  if (r.durationSec >= 40) xp += 10
  if (r.fillerTotal === 0) xp += 15
  else if (r.fillerTotal <= 2) xp += 5
  if (r.ideas.length && r.ideas.every((i) => i.said)) xp += 15
  if (r.wpm >= 120 && r.wpm <= 175) xp += 10
  return xp
}

export function xpForTwister(clarity: number): number {
  return 8 + Math.round(clarity * 12)
}
