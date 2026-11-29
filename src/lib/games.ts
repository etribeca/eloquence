// Analyse des nouveaux jeux : Vario Speed, Miroir, Doublage, Une minute chrono,
// Mot interdit, Cinq émotions. Fonctions pures, testées dans tests/run.ts.

import type { Alignment, WordStatus } from './align.ts'
import { countFillers, speakingSeconds, type Feedback, type Timing } from './analysis.ts'
import { pacerSchedule } from './pacer.ts'
import { countSyllables, normalizeWords, parseText, phoneticKey, similarity, stripAccents, type Word } from './text.ts'
import { firstVoice, lastVoice, silences, tunnels, voicedMsIn, voicedRuns, voiceProfile, type Frame, type Run } from './voice.ts'
import type { Gear } from '../data/vario.ts'
import type { Mood, Scene } from '../data/scenes.ts'

// ============================================================
// Outils communs
// ============================================================

/** Mots trop courants pour être reprochés quand ils reviennent souvent. */
export const STOP_WORDS = new Set(
  (
    'le la les l un une des de du d et ou a à au aux en dans sur sous pour par avec sans que qui quoi qu ce c cet cette ces ' +
    'se s sa son ses ma mon mes ta ton tes me m te t je j tu il elle on nous vous ils elles lui leur leurs y ne n pas plus ' +
    'moins tres tout tous toute toutes est es suis sont etre ete etait etais avait avais ai as avons avez ont fait faire ' +
    'comme mais donc car si alors aussi bien oui non ca cela ceci la ici quand ou dont meme encore puis apres avant moi toi ' +
    'eux va vais vas vont faut peut peux veux dit dis sais sait voir avoir parce quand quelque chose ah oh eh bon'
  ).split(' '),
)

const key = (w: string) => {
  const k = stripAccents(w.toLowerCase())
  return k.length > 4 ? k.replace(/[sx]$/, '') : k
}

/** Compte les mots porteurs de sens (hors mots-outils), pluriels regroupés. */
export function contentCounts(heard: string[], exempt: string[] = []): Map<string, number> {
  const skip = new Set(exempt.flatMap((e) => normalizeWords(e)).map(key))
  const counts = new Map<string, number>()
  for (const w of heard) {
    const k = key(w)
    if (k.length < 3 || STOP_WORDS.has(k) || skip.has(k)) continue
    counts.set(k, (counts.get(k) ?? 0) + 1)
  }
  return counts
}

/** Mots qui reviennent trop : au moins `min` fois et 3 % du discours. */
export function overusedWords(heard: string[], min = 4, exempt: string[] = []): { word: string; count: number }[] {
  const out: { word: string; count: number }[] = []
  for (const [word, count] of contentCounts(heard, exempt)) {
    if (count >= min && count >= heard.length * 0.03) out.push({ word, count })
  }
  return out.sort((a, b) => b.count - a.count)
}

/** Mots qui atteignent `n` occurrences (pour « Une minute chrono »). */
export function repeatedWords(heard: string[], n = 3, exempt: string[] = []): string[] {
  return [...contentCounts(heard, exempt)].filter(([, c]) => c >= n).map(([w]) => w)
}

const DOUBLES_OK = new Set(['nous', 'vous', 'tres', 'non', 'oui', 'si'])

/** Faux départs : le même mot dit deux fois de suite (« je je », « le le »). */
export function falseStarts(heard: string[]): number {
  let n = 0
  for (let k = 1; k < heard.length; k++) {
    const a = stripAccents(heard[k])
    if (a === stripAccents(heard[k - 1]) && !DOUBLES_OK.has(a)) n++
  }
  return n
}

/** Le mot interdit (ou sa famille) a-t-il été dit ? « trahison » attrape « trahir ». */
export function stemMatch(target: string, heard: string): boolean {
  const t = stripAccents(target.toLowerCase())
  const h = stripAccents(heard.toLowerCase())
  if (!t || !h) return false
  if (h === t) return true
  if (t.length <= 4) return h === t + 's' || h === t + 'x' || (t.length >= 3 && phoneticKey(t) === phoneticKey(h))
  const stem = t.slice(0, Math.max(4, Math.min(t.length - 3, 6)))
  if (h.startsWith(stem)) return true
  return h.length >= 4 && similarity(t, h) >= 0.85
}

/** Parmi `list` (mots ou expressions), ceux qui ont été prononcés. */
export function wordsSaid(list: string[], heard: string[]): string[] {
  return list.filter((item) => {
    const parts = normalizeWords(item).filter((p) => p.length >= 3 && !STOP_WORDS.has(stripAccents(p)))
    if (!parts.length) return false
    return parts.every((p) => heard.some((h) => stemMatch(p, h)))
  })
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b)
  return s.length ? s[Math.floor((s.length - 1) / 2)] : NaN
}

/** Clarté d'un groupe de mots d'après l'alignement : clair = 1, approximatif = ½. */
export function clarityOf(status: WordStatus[], from: number, to: number): number | null {
  let n = 0
  let sum = 0
  for (let i = from; i <= to; i++) {
    const s = status[i]
    if (s === 'skip') continue
    n++
    if (s === 'ok') sum += 1
    else if (s === 'approx') sum += 0.5
  }
  return n ? sum / n : null
}

// ============================================================
// Courbe de débit (dictée datée)
// ============================================================

export interface RatePoint {
  t: number
  wpm: number
}

/** Retard moyen de la dictée d'Apple sur la voix (s). */
export const DICTATION_LAG = 0.8

/**
 * Débit au fil du temps : nombre de mots entendus, glissé sur une fenêtre,
 * en tenant compte du retard de la dictée. Temps en secondes depuis le « Go ».
 */
export function rateCurve(samples: { t: number; text: string }[], t0: number, windowS = 8, stepS = 1, lag = DICTATION_LAG): RatePoint[] {
  const pts: { x: number; c: number }[] = []
  let max = 0
  for (const s of samples) {
    max = Math.max(max, normalizeWords(s.text).length)
    pts.push({ x: (s.t - t0) / 1000 - lag, c: max })
  }
  if (pts.length < 2) return []
  // Les premiers mots ont été dits avant le premier résultat.
  pts.unshift({ x: Math.max(0, pts[0].x - pts[0].c * 0.4), c: 0 })
  const count = (x: number) => {
    if (x <= pts[0].x) return 0
    for (let k = 1; k < pts.length; k++) {
      if (x <= pts[k].x) {
        const a = pts[k - 1]
        const b = pts[k]
        return b.x === a.x ? b.c : a.c + ((b.c - a.c) * (x - a.x)) / (b.x - a.x)
      }
    }
    return pts[pts.length - 1].c
  }
  const start = pts[0].x
  const end = pts[pts.length - 1].x
  const out: RatePoint[] = []
  for (let c = start; c <= end + 0.01; c += stepS) {
    const lo = Math.max(start, c - windowS / 2)
    const hi = Math.min(end, c + windowS / 2)
    if (hi - lo < 3) continue
    out.push({ t: c, wpm: Math.round(((count(hi) - count(lo)) / (hi - lo)) * 60) })
  }
  return out
}

// ============================================================
// Le Miroir : parole libre
// ============================================================

export interface MirrorResult {
  durationSec: number
  wordCount: number
  wpm: number
  curve: RatePoint[]
  /** Passages parlés, tunnels et pauses, en secondes depuis le « Go ». */
  runs: Run[]
  tunnels: Run[]
  pauses: Run[]
  hasVoice: boolean
  pausesPerMin: number | null
  longestRun: number | null
  fillers: { word: string; count: number }[]
  fillerTotal: number
  fillerMarks: number[]
  overused: { word: string; count: number }[]
  falseStarts: number
  pitchRange: number | null
  /** Débit du dernier tiers divisé par celui du premier tiers. */
  accel: number | null
  /** Moment où le débit est le plus haut. */
  peak: RatePoint | null
}

const rel = (runs: Run[], t0: number): Run[] => runs.map((r) => ({ start: (r.start - t0) / 1000, end: (r.end - t0) / 1000 }))

export function analyzeMirror(transcript: string, samples: { t: number; text: string }[], frames: Frame[], timing: Timing): MirrorResult {
  const t0 = timing.startedAt
  const heard = normalizeWords(transcript)
  const durationSec = speakingSeconds(timing)
  const curve = rateCurve(samples, t0)
  const hasVoice = frames.some((f) => f.voiced)
  const runs = hasVoice ? rel(voicedRuns(frames, 300), t0) : []
  const tun = hasVoice ? rel(tunnels(frames), t0) : []
  const pauses = hasVoice ? rel(silences(frames, 450), t0) : []
  const fillers = countFillers(transcript)

  // Date chaque mot tic : quand il apparaît dans la dictée.
  const fillerMarks: number[] = []
  let seen = 0
  for (const s of samples) {
    const n = countFillers(s.text).reduce((a, f) => a + f.count, 0)
    for (; seen < n; seen++) fillerMarks.push(Math.max(0, (s.t - t0) / 1000 - DICTATION_LAG))
  }

  let accel: number | null = null
  if (curve.length >= 6) {
    const third = Math.floor(curve.length / 3)
    const avg = (xs: RatePoint[]) => xs.reduce((a, p) => a + p.wpm, 0) / xs.length
    const a = avg(curve.slice(0, third))
    const b = avg(curve.slice(-third))
    if (a > 40) accel = b / a
  }
  const peak = curve.length ? curve.reduce((m, p) => (p.wpm > m.wpm ? p : m), curve[0]) : null
  const profile = voiceProfile(frames)
  return {
    durationSec,
    wordCount: heard.length,
    wpm: Math.round(heard.length / (durationSec / 60)),
    curve,
    runs,
    tunnels: tun,
    pauses,
    hasVoice,
    pausesPerMin: hasVoice ? pauses.length / (durationSec / 60) : null,
    longestRun: runs.length ? Math.max(...runs.map((r) => r.end - r.start)) : null,
    fillers,
    fillerTotal: fillers.reduce((a, f) => a + f.count, 0),
    fillerMarks,
    overused: overusedWords(heard),
    falseStarts: falseStarts(heard),
    pitchRange: profile.pitchRange,
    accel,
    peak,
  }
}

export interface Note extends Feedback {
  /** Moment à réécouter (s depuis le « Go »). */
  at?: number
}

/** « a, b et c » */
export function listFr(items: string[]): string {
  return items.length <= 1 ? items.join('') : items.slice(0, -1).join(', ') + ' et ' + items[items.length - 1]
}

/** Nombre à virgule, à la française. */
export const dec = (x: number, digits = 1) => x.toFixed(digits).replace('.', ',')

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`

/** Deux points forts et une seule chose à travailler. */
export function mirrorNotes(r: MirrorResult): { strengths: Note[]; focus: Note | null } {
  const strengths: { score: number; note: Note }[] = []
  const issues: { score: number; note: Note }[] = []
  const perMin = (n: number) => n / Math.max(0.5, r.durationSec / 60)

  if (r.wpm >= 115 && r.wpm <= 170) strengths.push({ score: 5, note: { tone: 'great', title: 'Débit agréable', text: `${r.wpm} mots par minute : on te suit sans effort.` } })
  else if (r.wpm > 185)
    issues.push({
      score: 4 + (r.wpm - 185) / 10,
      note: { tone: 'work', title: 'Ça va très vite', text: `${r.wpm} mots par minute. Essaie de finir chaque phrase par un vrai point : une seconde de silence.`, at: r.peak?.t },
    })
  else if (r.wpm < 95) issues.push({ score: 1.5, note: { tone: 'good', title: 'Tout en douceur', text: 'Tu peux laisser les mots s’enchaîner un peu plus.' } })

  if (r.hasVoice) {
    if (!r.tunnels.length && r.durationSec >= 20)
      strengths.push({ score: 6, note: { tone: 'great', title: 'Tu respires', text: 'Aucune longue tirade sans pause. C’est ce qui rend un discours facile à écouter.' } })
    else if (r.tunnels.length) {
      const worst = r.tunnels.reduce((m, t) => (t.end - t.start > m.end - m.start ? t : m), r.tunnels[0])
      const len = Math.round(worst.end - worst.start)
      issues.push({
        score: 5 + r.tunnels.length + len / 6,
        note: {
          tone: 'work',
          title: r.tunnels.length > 1 ? `${r.tunnels.length} tunnels sans respirer` : 'Un tunnel sans respirer',
          text: `À ${mmss(worst.start)}, tu as parlé ${len} secondes d’affilée. Touche la frise pour l’écouter, puis place une pause à chaque idée.`,
          at: worst.start,
        },
      })
    }
    if (r.pausesPerMin !== null && r.pausesPerMin >= 10 && r.durationSec >= 20)
      strengths.push({ score: 4, note: { tone: 'great', title: 'Des silences', text: 'Tu laisses de l’air entre tes idées. Ça donne de l’assurance.' } })
  }

  const tics = perMin(r.fillerTotal)
  if (r.fillerTotal === 0 && r.durationSec >= 20) strengths.push({ score: 4, note: { tone: 'great', title: 'Zéro tic', text: 'Pas de « genre », « en fait » ou « du coup ». Bravo.' } })
  else if (tics > 3)
    issues.push({
      score: 2 + tics,
      note: {
        tone: 'work',
        title: `${r.fillerTotal} mots tics`,
        text: `Surtout ${listFr(r.fillers.slice(0, 3).map((f) => `« ${f.word} »${f.count > 1 ? ` ×${f.count}` : ''}`))}. Remplace-les par un silence.`,
        at: r.fillerMarks[0],
      },
    })

  if (r.accel !== null && r.accel > 1.25)
    issues.push({
      score: 3 + (r.accel - 1.25) * 10,
      note: { tone: 'work', title: 'Tu accélères en t’emballant', text: `Ton débit monte de ${Math.round((r.accel - 1) * 100)} % entre le début et la fin. Garde le rythme du départ.`, at: r.peak?.t },
    })
  else if (r.accel !== null && r.accel >= 0.85 && r.durationSec >= 30)
    strengths.push({ score: 3, note: { tone: 'great', title: 'Rythme régulier', text: 'Ton débit reste stable du début à la fin.' } })

  if (r.pitchRange !== null) {
    if (r.pitchRange >= 7) strengths.push({ score: 3.5, note: { tone: 'great', title: 'Voix vivante', text: 'Ta voix monte et descend : on sent ce que tu penses.' } })
    else if (r.pitchRange < 4) issues.push({ score: 2.5, note: { tone: 'work', title: 'Voix un peu plate', text: 'Ta voix reste sur la même note. Appuie sur les mots importants, comme si tu les soulignais.' } })
  }

  if (r.overused.length) {
    const o = r.overused[0]
    issues.push({ score: 1.5 + o.count / 2, note: { tone: 'good', title: `« ${o.word} » ×${o.count}`, text: 'Ce mot revient souvent. Cherche un synonyme, ou reformule.' } })
  } else if (r.wordCount >= 60) strengths.push({ score: 2, note: { tone: 'great', title: 'Vocabulaire varié', text: 'Aucun mot ne revient en boucle.' } })

  if (r.falseStarts >= 3)
    issues.push({ score: 2 + r.falseStarts / 2, note: { tone: 'work', title: 'Des faux départs', text: `${r.falseStarts} mots répétés deux fois de suite (« je je »). Signe que la bouche part avant l’idée : pense ta phrase, puis dis-la.` } })

  if (r.durationSec >= 60) strengths.push({ score: 2.5, note: { tone: 'great', title: 'Tu tiens la distance', text: 'Plus d’une minute de parole, sans te perdre.' } })

  strengths.sort((a, b) => b.score - a.score)
  issues.sort((a, b) => b.score - a.score)
  return { strengths: strengths.slice(0, 2).map((s) => s.note), focus: issues[0]?.note ?? null }
}

export function xpForMirror(r: MirrorResult): number {
  let xp = 20
  if (r.durationSec >= 45) xp += 10
  if (r.wpm >= 115 && r.wpm <= 170) xp += 10
  if (r.hasVoice && !r.tunnels.length) xp += 10
  if (r.fillerTotal === 0) xp += 5
  return xp
}

// ============================================================
// Vario Speed : changer de vitesse sur commande
// ============================================================

export interface CourseSeg {
  gear: Gear
  /** Premier et dernier mot (inclus) dans la liste complète. */
  start: number
  end: number
  /** Pause dramatique demandée après le segment (s). */
  hold: number
}

export interface Course {
  words: Word[]
  segs: CourseSeg[]
  segOf: number[]
}

export function buildCourse(segments: { gear: Gear; text: string; hold?: number }[]): Course {
  const words: Word[] = []
  const segs: CourseSeg[] = []
  const segOf: number[] = []
  segments.forEach((s) => {
    const ws = parseText(s.text)
    if (!ws.length) return
    const start = words.length
    ws.forEach((w) => {
      words.push(w)
      segOf.push(segs.length)
    })
    const last = words[words.length - 1]
    // Fin de segment = respiration ; la pause dramatique est gérée à part.
    last.breathAfter = true
    last.pauseAfter = Math.max(last.pauseAfter, 0.5)
    segs.push({ gear: s.gear, start, end: words.length - 1, hold: s.hold ?? 0 })
  })
  return { words, segs, segOf }
}

/** Mode surprise : un texte de lecture découpé en phrases, vitesses tirées au sort. */
export function surpriseCourse(text: string, rng: () => number = Math.random): Course {
  const words = parseText(text)
  const cuts: number[] = []
  let size = 0
  words.forEach((w, i) => {
    size++
    const sentenceEnd = /[.!?…]["»”]?$/.test(w.display)
    if ((sentenceEnd && size >= 9) || size >= 26 || i === words.length - 1) {
      cuts.push(i)
      size = 0
    }
  })
  const gears: Gear[] = []
  const all: Gear[] = ['slow', 'normal', 'fast']
  cuts.forEach((_, k) => {
    if (k === 0) return gears.push('normal')
    const prev = gears[k - 1]
    const unused = all.filter((g) => g !== prev && !gears.includes(g))
    const pool = unused.length ? unused : all.filter((g) => g !== prev)
    gears.push(pool[Math.floor(rng() * pool.length)])
  })
  const segs: CourseSeg[] = []
  const segOf: number[] = []
  let start = 0
  cuts.forEach((end, k) => {
    for (let i = start; i <= end; i++) segOf.push(k)
    words[end].breathAfter = true
    segs.push({ gear: gears[k], start, end, hold: 0 })
    start = end + 1
  })
  return { words, segs, segOf }
}

/** Vitesse visée et zone acceptée pour chaque rapport, autour du débit cible. */
export function gearZone(gear: Gear, target: number): { wpm: number; zone: [number, number] } {
  if (gear === 'slow') return { wpm: target - 40, zone: [target - 75, target - 18] }
  if (gear === 'fast') return { wpm: target + 45, zone: [target + 20, target + 110] }
  return { wpm: target, zone: [target - 20, target + 18] }
}

/** Instant prévu de chaque mot (s), segment par segment, pauses dramatiques comprises. */
export function courseSchedule(course: Course, target: number): number[] {
  const out: number[] = []
  let offset = 0
  for (const seg of course.segs) {
    const ws = course.words.slice(seg.start, seg.end + 1)
    const times = pacerSchedule(ws, gearZone(seg.gear, target).wpm)
    for (let k = 0; k < ws.length; k++) out.push(offset + times[k])
    offset += times[ws.length] + seg.hold
  }
  out.push(offset)
  return out
}

export interface VarioSegResult {
  gear: Gear
  words: number
  seconds: number | null
  wpm: number | null
  clarity: number | null
  hit: boolean | null
  hold: number
  holdSec: number | null
  holdOk: boolean | null
}

export interface VarioResult {
  segs: VarioSegResult[]
  hits: number
  measured: number
  holdsOk: number
  holds: number
  /** Débit moyen en rapide divisé par celui en lent. */
  contrast: number | null
  clarity: number | null
}

/**
 * Durée de chaque segment d'après l'instant où la dictée a atteint son dernier
 * mot. Le retard de la dictée est le même partout, donc il s'annule dans
 * les différences ; on le corrige seulement pour le premier segment.
 */
export function analyzeVario(
  course: Course,
  positions: { t: number; p: number }[],
  alignment: Alignment,
  frames: Frame[],
  t0: number,
  target: number,
): VarioResult {
  const reach = (b: number): number | null => {
    const k = positions.findIndex((s) => s.p >= b)
    if (k < 0) return null
    if (k === 0) return positions[0].t
    const a = positions[k - 1]
    const c = positions[k]
    // Interpolation entre le dernier point avant et le premier point après.
    return a.t + ((c.t - a.t) * (b - a.p)) / Math.max(1, c.p - a.p)
  }
  const voiced = frames.some((f) => f.voiced)
  const lastSeg = course.segs[course.segs.length - 1]
  const lastReach = reach(lastSeg.end)
  let lag = DICTATION_LAG
  if (voiced && lastReach !== null) {
    const lv = lastVoice(frames, -Infinity, Infinity)
    if (lv !== null) lag = Math.min(2, Math.max(0.2, lastReach - (lv - t0) / 1000))
  }
  // Début de la lecture : la voix au micro, sinon le premier mot dicté.
  const fromDictation = positions.length ? Math.max(0, positions[0].t - lag - (60 / target) * (positions[0].p + 1)) : 0
  const fv = voiced ? firstVoice(frames, t0, Infinity) : null
  const firstEnd = reach(course.segs[0].end)
  let start0 = fv !== null ? (fv - t0) / 1000 : fromDictation
  // Voix détectée incohérente (bruit avant, ou rien avant la fin du segment) : on se fie à la dictée.
  if (firstEnd !== null) {
    const words0 = course.segs[0].end - course.segs[0].start + 1
    const d = firstEnd - lag - start0
    if (d < words0 * 0.15 || d > words0 * 1.5) start0 = fromDictation
  }

  const sil = voiced ? silences(frames, 450).map((r) => ({ start: (r.start - t0) / 1000, end: (r.end - t0) / 1000 })) : []
  const segs: VarioSegResult[] = []
  let prevEnd: number | null = start0
  let prevHold = 0
  for (const seg of course.segs) {
    const r = reach(seg.end)
    const end = r !== null ? r - lag : null
    const words = seg.end - seg.start + 1
    let seconds: number | null = null
    if (end !== null && prevEnd !== null) seconds = end - prevEnd - prevHold
    if (seconds !== null && seconds < words * 0.15) seconds = null // trop court pour être mesuré
    const wpm = seconds !== null ? Math.round((words / seconds) * 60) : null
    const clarity = alignment.position >= seg.start ? clarityOf(alignment.status, seg.start, Math.min(seg.end, alignment.position)) : null
    const zone = gearZone(seg.gear, target).zone
    let hit: boolean | null = null
    if (wpm !== null) hit = wpm >= zone[0] && wpm <= zone[1] && (seg.gear !== 'fast' || (clarity ?? 1) >= 0.75)

    let holdSec: number | null = null
    let holdOk: boolean | null = null
    prevHold = 0
    if (seg.hold && end !== null) {
      if (voiced) {
        const near = sil.filter((s) => s.start >= end - 1.2 && s.start <= end + 1.5)
        holdSec = near.length ? Math.max(...near.map((s) => s.end - s.start)) : 0
        holdOk = holdSec >= Math.max(0.8, seg.hold * 0.7)
        prevHold = holdSec
      } else {
        prevHold = seg.hold * 0.8
      }
    }
    segs.push({ gear: seg.gear, words, seconds, wpm, clarity, hit, hold: seg.hold, holdSec, holdOk })
    prevEnd = end
  }
  const measured = segs.filter((s) => s.hit !== null)
  const avg = (g: Gear) => {
    const xs = segs.filter((s) => s.gear === g && s.wpm !== null).map((s) => s.wpm!)
    return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null
  }
  const fast = avg('fast')
  const slow = avg('slow')
  const holds = segs.filter((s) => s.hold > 0 && s.holdOk !== null)
  return {
    segs,
    hits: measured.filter((s) => s.hit).length,
    measured: measured.length,
    holdsOk: holds.filter((s) => s.holdOk).length,
    holds: holds.length,
    contrast: fast !== null && slow !== null && slow > 0 ? fast / slow : null,
    clarity: alignment.position >= 0 ? alignment.clarity : null,
  }
}

export function xpForVario(r: VarioResult): number {
  return 15 + r.hits * 5 + r.holdsOk * 5 + (r.contrast !== null && r.contrast >= 1.6 ? 10 : 0)
}

// ============================================================
// Doublage
// ============================================================

export const MEASURABLE_MOODS: Mood[] = ['chuchote', 'colere', 'joie', 'triste', 'surpris', 'peur']

export const MOOD_LABEL: Record<Mood, string> = {
  neutre: 'Neutre',
  chuchote: 'Chuchoté',
  colere: 'En colère',
  joie: 'Joyeuse',
  triste: 'Triste',
  peur: 'Effrayée',
  ironique: 'Ironique',
  determine: 'Déterminée',
  gene: 'Gênée',
  surpris: 'Surprise',
}

/** Durée accordée à une réplique : un débit posé, plus une petite marge. */
export function slotSeconds(text: string, level: 1 | 2 | 3, mood: Mood): number {
  const syl = parseText(text).reduce((a, w) => a + w.parts.reduce((b, p) => b + countSyllables(p), 0), 0)
  const rate = level === 1 ? 4.2 : level === 2 ? 4.6 : 5
  const factor = mood === 'triste' ? 1.15 : mood === 'chuchote' ? 1.1 : mood === 'colere' || mood === 'peur' ? 0.95 : 1
  return Math.max(1.6, (syl / rate) * factor + 0.6)
}

export interface DubScript {
  words: Word[]
  lineOf: number[]
  /** Premier et dernier mot de chaque réplique. */
  spans: [number, number][]
}

export function buildScript(scene: Scene): DubScript {
  const words: Word[] = []
  const lineOf: number[] = []
  const spans: [number, number][] = []
  scene.lines.forEach((l, i) => {
    const ws = parseText(l.text)
    const a = words.length
    ws.forEach((w) => {
      words.push(w)
      lineOf.push(i)
    })
    spans.push([a, words.length - 1])
  })
  return { words, lineOf, spans }
}

export type DubStatus = 'sync' | 'late' | 'over' | 'rushed' | 'silent' | 'unknown'

export interface DubLineResult {
  line: number
  status: DubStatus
  delay: number | null
  fill: number | null
  clarity: number | null
  mood: Mood
  moodOk: boolean | null
}

export interface DubResult {
  lines: DubLineResult[]
  sync: number
  measured: number
  moodsOk: number
  moodsMeasured: number
  clarity: number | null
}

/** `slots` : début et fin (ms) de chaque réplique pendant la prise. */
export function analyzeDub(scene: Scene, script: DubScript, alignment: Alignment | null, slots: { start: number; end: number }[], frames: Frame[]): DubResult {
  const voiced = frames.some((f) => f.voiced)
  const mine = scene.lines.map((l, i) => ({ l, i })).filter((x) => x.l.who === 'you' && slots[x.i])
  const profiles = new Map(mine.map(({ i }) => [i, voiceProfile(frames, slots[i].start - 300, slots[i].end + 300)]))
  const dbs = [...profiles.values()].map((p) => p.db).filter((x): x is number => x !== null)
  const pitches = [...profiles.values()].map((p) => p.pitch).filter((x): x is number => x !== null)
  const baseDb = dbs.length >= 2 ? median(dbs) : null
  const basePitch = pitches.length >= 2 ? median(pitches) : null

  const lines: DubLineResult[] = mine.map(({ l, i }) => {
    const { start, end } = slots[i]
    const dur = end - start
    const span = script.spans[i]
    const clarity = alignment ? clarityOf(alignment.status, span[0], span[1]) : null
    let status: DubStatus = 'unknown'
    let delay: number | null = null
    let fill: number | null = null
    if (voiced) {
      const on = firstVoice(frames, start - 400, end)
      if (on === null) {
        status = l.mood === 'chuchote' && (clarity ?? 0) > 0.3 ? 'unknown' : 'silent'
      } else {
        const off = lastVoice(frames, start - 400, end) ?? on
        delay = on - start
        fill = (off - Math.max(on, start)) / dur
        const overflow = voicedMsIn(frames, end, end + 450) >= 200
        if (overflow) status = 'over'
        else if (delay > 700) status = 'late'
        else if (fill < 0.55) status = 'rushed'
        else status = 'sync'
      }
    }
    let moodOk: boolean | null = null
    const p = profiles.get(i)!
    if (MEASURABLE_MOODS.includes(l.mood) && baseDb !== null && p.voicedMs > 200) {
      if (l.mood === 'chuchote') moodOk = (p.db ?? 0) <= baseDb - 4 || p.pitchedRatio < 0.3
      else if (l.mood === 'colere') moodOk = (p.db ?? -99) >= baseDb + 2.5
      else if (basePitch !== null && p.pitch !== null) {
        if (l.mood === 'triste') moodOk = p.pitch <= basePitch - 1 || (p.db ?? 0) <= baseDb - 2.5
        else moodOk = p.pitch >= basePitch + 1.5 || (p.pitchRange ?? 0) >= 9
      }
    }
    return { line: i, status, delay, fill, clarity, mood: l.mood, moodOk }
  })
  const measured = lines.filter((x) => x.status !== 'unknown')
  const moods = lines.filter((x) => x.moodOk !== null)
  const clar = lines.map((x) => x.clarity).filter((x): x is number => x !== null)
  return {
    lines,
    sync: measured.filter((x) => x.status === 'sync').length,
    measured: measured.length,
    moodsOk: moods.filter((x) => x.moodOk).length,
    moodsMeasured: moods.length,
    clarity: clar.length ? clar.reduce((a, b) => a + b, 0) / clar.length : null,
  }
}

export function xpForDub(r: DubResult): number {
  return 20 + r.sync * 4 + r.moodsOk * 4 + Math.round((r.clarity ?? 0) * 15)
}

// ============================================================
// Cinq émotions
// ============================================================

export type EmotionKey = 'neutre' | 'joie' | 'colere' | 'tristesse' | 'chuchote'

export interface Take {
  db: number | null
  pitch: number | null
  range: number | null
  pitchedRatio: number
  seconds: number
  clarity: number
}

export function takeFrom(frames: Frame[], seconds: number, clarity: number): Take {
  const p = voiceProfile(frames)
  return { db: p.db, pitch: p.pitch, range: p.pitchRange, pitchedRatio: p.pitchedRatio, seconds, clarity }
}

export interface Verdict {
  ok: boolean | null
  /** Écarts mesurés par rapport à la voix neutre. */
  loud: number | null
  pitch: number | null
  speed: number | null
  text: string
}

export function judgeTake(kind: EmotionKey, t: Take, neutral: Take | null): Verdict {
  if (!neutral || kind === 'neutre') return { ok: null, loud: null, pitch: null, speed: null, text: 'Ta voix de référence.' }
  const loud = t.db !== null && neutral.db !== null ? t.db - neutral.db : null
  const pitch = t.pitch !== null && neutral.pitch !== null ? t.pitch - neutral.pitch : null
  const speed = neutral.seconds > 0 && t.seconds > 0 ? neutral.seconds / t.seconds : null
  const range = t.range !== null && neutral.range !== null ? t.range - neutral.range : null
  const v = (ok: boolean | null, yes: string, no: string): Verdict => ({ ok, loud, pitch, speed, text: ok === null ? 'Je n’ai pas assez entendu ta voix.' : ok ? yes : no })
  if (loud === null && kind !== 'chuchote') return v(null, '', '')
  switch (kind) {
    case 'joie':
      return v(
        (pitch ?? 0) >= 1.5 || (range ?? 0) >= 2.5,
        'Ta voix monte et s’illumine : on entend le sourire.',
        'Encore trop proche du neutre. Souris vraiment en parlant, ta voix montera toute seule.',
      )
    case 'colere':
      return v((loud ?? 0) >= 3, 'Plus forte et plus dure : on sent la colère.', 'Pas encore assez de force. Appuie sur les consonnes, comme si tu les cognais.')
    case 'tristesse':
      return v(
        (pitch ?? 0) <= -1 || (speed ?? 1) <= 0.87 || (loud ?? 0) <= -3,
        'Plus lente et plus basse : la tristesse passe.',
        'Ralentis et laisse ta voix descendre en fin de phrase.',
      )
    case 'chuchote':
      return v(
        (loud !== null && loud <= -6) || (t.pitchedRatio < 0.3 && (loud === null || loud <= -2)),
        t.clarity >= 0.7 ? 'Un vrai chuchotement, et on comprend tout !' : 'Un vrai chuchotement. Articule un peu plus pour qu’on comprenne.',
        'C’est encore une voix normale. Souffle les mots, sans faire vibrer ta gorge.',
      )
  }
  return v(null, '', '')
}

export function xpForEmotions(hits: number): number {
  return 15 + hits * 8
}

// ============================================================
// Une minute chrono et Mot interdit
// ============================================================

export const MINUTE_SEC = 60
export const HESITATION_MS = 3000
export const SPRINT_WPM = 190

export function minuteStars(faults: number): number {
  return faults === 0 ? 3 : faults <= 2 ? 2 : faults <= 4 ? 1 : 0
}

export function xpForMinute(seconds: number, faults: number): number {
  return 10 + Math.round(Math.min(seconds, MINUTE_SEC) / 3) + minuteStars(faults) * 5
}

export function tabooStars(buzz: number, clues: number, words: number): number {
  if (words < 8) return 0
  return (buzz === 0 ? 2 : buzz === 1 ? 1 : 0) + (clues >= 2 ? 1 : 0)
}
