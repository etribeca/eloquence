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

console.log(failed ? `\n${failed} échec(s)` : '\nTout est vert.')
process.exit(failed ? 1 : 0)
