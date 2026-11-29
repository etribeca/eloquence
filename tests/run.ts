// Tests rapides de l'analyse (node --experimental-strip-types).
import { parseText, expectedTokens, normalizeWords, phoneticKey, similarity } from '../src/lib/text.ts'
import { align } from '../src/lib/align.ts'
import { analyzePitch, countFillers } from '../src/lib/analysis.ts'

let failed = 0
function check(name: string, cond: boolean, info?: unknown) {
  if (!cond) failed++
  console.log(`${cond ? '✓' : '✗'} ${name}${cond ? '' : ' → ' + JSON.stringify(info)}`)
}

check('nombres → lettres', normalizeWords('16 chaises et 3 tortues, 18 heures').join(' ') === 'seize chaises et trois tortues dix huit heures', normalizeWords('16 chaises et 3 tortues, 18 heures'))
check('apostrophes', normalizeWords("L’archiduchesse s'est levée").join(' ') === 'l archiduchesse s est levée')
check('homophones vert/verre/vers', new Set(['vert', 'verre', 'vers', 'ver'].map(phoneticKey)).size === 1, ['vert', 'verre', 'vers', 'ver'].map(phoneticKey))
check('le ≠ la', similarity('le', 'la') < 0.67)
check('sèches ≈ seiches', similarity('sèches', 'seiches') >= 0.67, similarity('sèches', 'seiches'))

const words = parseText("Les chaussettes de {Seo-yeon} sont-elles sèches, | ou archi-sèches ? « Oui », dit-elle.")
check('souffle', words[5].breathAfter && words[5].pauseAfter >= 0.6, words[5])
check('nom propre non noté', words[3].scored === false)
check('ponctuation collée', words.some(w => w.display.endsWith('?')), words.map(w => w.display))
const exp = expectedTokens(words)

const full = align(words, exp, normalizeWords('les chaussettes de sayon sont elles sèches ou archi sèches oui dit elle'))
check('lecture parfaite = 100 %', full.clarity === 1 && full.position === words.length - 1, full)

const partial = align(words, exp, normalizeWords('les chaussettes de sont elles'))
check('lecture partielle : position', partial.position === 4, partial)
check('lecture partielle : reste non lu', partial.status[6] === 'unread', partial.status)

const mumbled = align(words, exp, normalizeWords('les chaussures de sont elles sèche ou archi oui dit elle'))
check('mots ratés détectés', mumbled.status[1] !== 'ok' && mumbled.clarity < 1, mumbled)

const pitch = analyzePitch("je pense que les chats sont top d'abord ils sont indépendants ensuite les câlins donc adopte un chat", { startedAt: 0, stoppedAt: 30000, firstResultAt: 0, lastResultAt: 0, voice: null }, [
  { label: 'a', keyword: 'les chats' }, { label: 'b', keyword: 'indépendants' }, { label: 'c', keyword: 'câlins' }, { label: 'd', keyword: 'adopte un chat' },
])
check('pitch : idées dans l’ordre', pitch.inOrder && pitch.ideas.every((i) => i.said), pitch)
const partialPitch = analyzePitch('les chats sont indépendants', { startedAt: 0, stoppedAt: 10000, firstResultAt: 0, lastResultAt: 0, voice: null }, [
  { label: 'a', keyword: 'les chats' }, { label: 'd', keyword: 'adopte un chat' },
])
check('pitch : idée non dite pas comptée', !partialPitch.ideas[1].said, partialPitch.ideas)
check('mots tics', countFillers('euh genre du coup en fait genre').reduce((a, f) => a + f.count, 0) === 5, countFillers('euh genre du coup en fait genre'))

// --- Nouveaux jeux ---
import { detectPitch, voiceProfile, tunnels, type Frame } from '../src/lib/voice.ts'
import {
  stemMatch, wordsSaid, overusedWords, falseStarts, repeatedWords, rateCurve, buildCourse, courseSchedule,
  surpriseCourse, analyzeVario, slotSeconds, analyzeDub, buildScript, judgeTake, analyzeMirror, mirrorNotes,
} from '../src/lib/games.ts'
import { countSyllables } from '../src/lib/text.ts'
import { VARIO_TEXTS } from '../src/data/vario.ts'
import { SCENES } from '../src/data/scenes.ts'
import { TABOO_CARDS } from '../src/data/taboo.ts'
import { TEXTS } from '../src/data/texts.ts'

{
  const sr = 48000
  const buf = new Float32Array(2048)
  for (let i = 0; i < buf.length; i++) buf[i] = Math.sin((2 * Math.PI * 220 * i) / sr) * 0.5 + 0.2 * Math.sin((2 * Math.PI * 440 * i) / sr)
  const f = detectPitch(buf, sr)
  check('hauteur : 220 Hz', Math.abs(f - 220) < 4, f)
  const noise = new Float32Array(2048).map(() => Math.random() - 0.5)
  check('hauteur : bruit = 0', detectPitch(noise, sr) === 0, detectPitch(noise, sr))
}

// Images synthétiques : `pattern` = suite de [voix?, durée ms]
function frames(pattern: [boolean, number, number?, number?][], t0 = 0): Frame[] {
  const out: Frame[] = []
  let t = t0
  for (const [voiced, ms, db = -20, f0 = 200] of pattern) {
    for (let k = 0; k < ms / 40; k++) {
      out.push({ t, db: voiced ? db : -60, voiced, f0: voiced ? f0 : 0 })
      t += 40
    }
  }
  return out
}

check('tunnel détecté', tunnels(frames([[true, 10000], [false, 600], [true, 2000]])).length === 1)
check('respirations = pas de tunnel', tunnels(frames([[true, 4000], [false, 400], [true, 4000], [false, 400], [true, 4000]])).length === 0)
check('profil de voix', voiceProfile(frames([[true, 1000, -18, 220]])).pitchHz !== null && Math.abs(voiceProfile(frames([[true, 1000, -18, 220]])).pitchHz! - 220) < 1)

check('syllabes', countSyllables('chaussettes') === 2 && countSyllables('bonjour') === 2 && countSyllables('parapluie') === 3, ['chaussettes', 'bonjour', 'parapluie'].map(countSyllables))

check('racine : trahison ~ trahir', stemMatch('trahison', 'trahir'))
check('racine : chat ≠ château', !stemMatch('chat', 'chateau'))
check('racine : chat ~ chats', stemMatch('chat', 'chats'))
check('racine : école ~ écolier', stemMatch('école', 'écolier'))
check('expression : bubble tea', wordsSaid(['bubble tea'], normalizeWords('un bubble tea glacé')).length === 1)

const chatter = normalizeWords('c est trop bien trop drôle trop beau et trop cool vraiment je je pense que oui')
check('mot trop répété', overusedWords(chatter)[0]?.word === 'trop', overusedWords(chatter))
check('faux départs', falseStarts(chatter) === 1, falseStarts(chatter))
check('répétitions sauf le sujet', repeatedWords(normalizeWords('chaussettes chaussettes chaussettes rouges rouges rouges'), 3, ['Les chaussettes']).join() === 'rouge', repeatedWords(normalizeWords('chaussettes chaussettes chaussettes rouges rouges rouges'), 3, ['Les chaussettes']))

{
  // 2,5 mots par seconde = 150 mots/min, résultats toutes les 400 ms.
  const samples = Array.from({ length: 60 }, (_, k) => ({ t: 1000 + k * 400, text: Array(Math.round((k + 1) * 1)).fill('mot').join(' ') }))
  const curve = rateCurve(samples, 0)
  const mid = curve[Math.floor(curve.length / 2)]
  check('courbe de débit ≈ 150', mid && Math.abs(mid.wpm - 150) < 12, mid)
}

for (const t of VARIO_TEXTS) {
  const c = buildCourse(t.segments)
  const sched = courseSchedule(c, 140)
  const ok = c.segs.length === t.segments.length && sched.length === c.words.length + 1 && sched.every((x, i) => i === 0 || x >= sched[i - 1])
  if (!ok) check(`vario ${t.id} : parcours`, false, c.segs.length)
}
check('vario : tous les parcours se construisent', true)
{
  const c = surpriseCourse(TEXTS[0].text, () => 0.3)
  check('surprise : commence en normal', c.segs[0].gear === 'normal')
  check('surprise : jamais deux fois la même vitesse', c.segs.every((s, k) => k === 0 || s.gear !== c.segs[k - 1].gear), c.segs.map((s) => s.gear))
}

{
  // Trois segments de 10 mots : lent (100), normal (140), rapide (190).
  const c = buildCourse([
    { gear: 'slow', text: 'un deux trois quatre cinq six sept huit neuf dix.' },
    { gear: 'normal', text: 'onze douze treize quatorze quinze seize vingt trente quarante cinquante.' },
    { gear: 'fast', text: 'lundi mardi mercredi jeudi vendredi samedi dimanche janvier février mars.' },
  ])
  const rates = [100, 140, 190]
  const positions: { t: number; p: number }[] = []
  let t = 0.5 + 0.8
  rates.forEach((r, s) => {
    for (let k = 0; k < 10; k++) {
      t += 60 / r
      positions.push({ t, p: s * 10 + k })
    }
  })
  const heard = normalizeWords(c.words.map((w) => w.display).join(' '))
  const alignment = align(c.words, expectedTokens(c.words), heard)
  const r = analyzeVario(c, positions, alignment, [], 0, 140)
  check('vario : les trois vitesses réussies', r.hits === 3 && r.measured === 3, r.segs.map((s) => s.wpm))
  check('vario : amplitude ≈ 1,9', r.contrast !== null && Math.abs(r.contrast - 1.9) < 0.25, r.contrast)
}

for (const sc of SCENES) {
  if (!sc.lines.some((l) => l.who === 'you')) check(`scène ${sc.id} sans réplique`, false)
  for (const l of sc.lines) {
    const d = slotSeconds(l.text, sc.level, l.mood)
    if (!(d >= 1.6 && d < 12)) check(`scène ${sc.id} : durée`, false, [l.text, d])
  }
}
check('scènes : durées de réplique raisonnables', true)

{
  const scene = SCENES[0]
  const script = buildScript(scene)
  const youIdx = scene.lines.findIndex((l) => l.who === 'you')
  const slots: { start: number; end: number }[] = []
  slots[youIdx] = { start: 10000, end: 14000 }
  const fr = (fill: number) => frames([[false, 10000], [false, 200], [true, 4000 * fill - 200], [false, 4000 * (1 - fill) + 1000]])
  const sync = analyzeDub(scene, script, null, slots, fr(0.85))
  const rushed = analyzeDub(scene, script, null, slots, fr(0.4))
  check('doublage : réplique calée = synchro', sync.lines[0]?.status === 'sync', sync.lines[0])
  check('doublage : finie trop tôt = trop rapide', rushed.lines[0]?.status === 'rushed', rushed.lines[0])
}

{
  const neutral = { db: -25, pitch: 10, range: 4, pitchedRatio: 0.9, seconds: 2, clarity: 1 }
  check('émotion : colère plus forte', judgeTake('colere', { ...neutral, db: -20 }, neutral).ok === true)
  check('émotion : colère trop proche', judgeTake('colere', { ...neutral, db: -24 }, neutral).ok === false)
  check('émotion : chuchoté sans hauteur', judgeTake('chuchote', { ...neutral, db: -40, pitchedRatio: 0.1 }, neutral).ok === true)
  check('émotion : tristesse plus lente', judgeTake('tristesse', { ...neutral, seconds: 2.6 }, neutral).ok === true)
}

{
  const samples = Array.from({ length: 50 }, (_, k) => ({ t: 1000 + k * 600, text: Array(k * 2 + 2).fill('idée').join(' ') + (k > 20 ? ' genre' : '') }))
  const fr = frames([[true, 14000], [false, 600], [true, 15000]])
  const transcript = samples[samples.length - 1].text
  const r = analyzeMirror(transcript, samples, fr, { startedAt: 0, stoppedAt: 31000, firstResultAt: 1000, lastResultAt: 30400, voice: { firstVoiceAt: 0, lastVoiceAt: 29600, pauses: [600], voicedMs: 29000 } })
  const notes = mirrorNotes(r)
  check('miroir : tunnels repérés', r.tunnels.length === 2, r.tunnels)
  check('miroir : un seul point à travailler', notes.focus !== null && notes.strengths.length <= 2, notes)
}

for (const card of TABOO_CARDS) {
  const banned = [card.word, ...card.forbidden]
  const bad = card.clues.filter((c) => wordsSaid(banned, normalizeWords(c)).length > 0)
  if (bad.length) check(`mot interdit ${card.id} : indice qui buzze`, false, bad)
}
check('mot interdit : aucun indice ne déclenche le buzz', true)

console.log(failed ? `\n${failed} échec(s)` : '\nTout est vert.')
process.exit(failed ? 1 : 0)
