// Découpage et normalisation du français, pour comparer ce qui est lu
// avec ce que la reconnaissance vocale a compris.
//
// Syntaxe des textes :
//   |        marque de souffle (petite pause conseillée)
//   {mot}    mot affiché mais non noté (noms propres que la dictée connaît mal)

export interface Word {
  /** Texte affiché, ponctuation comprise. */
  display: string
  /** Sous-mots normalisés (« l'aube » → ["l", "aube"]). */
  parts: string[]
  /** Faux pour les noms propres entre accolades. */
  scored: boolean
  /** Pause marquée par la ponctuation ou un souffle, en secondes. */
  pauseAfter: number
  breathAfter: boolean
}

export interface Token {
  norm: string
  word: number
}

const UNITS = [
  'zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix',
  'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize',
]
const TENS: Record<number, string> = {
  2: 'vingt', 3: 'trente', 4: 'quarante', 5: 'cinquante', 6: 'soixante', 8: 'quatre-vingt',
}

/** Écrit un nombre en lettres (0 à 9999), assez pour la dictée. */
export function numberToFrench(n: number): string {
  if (n < 17) return UNITS[n]
  if (n < 20) return 'dix-' + UNITS[n - 10]
  if (n < 100) {
    let t = Math.floor(n / 10)
    let u = n % 10
    if (t === 7 || t === 9) {
      t -= 1
      u += 10
    }
    const base = TENS[t]
    if (u === 0) return t === 8 ? 'quatre-vingts' : base
    if (u === 1 && t !== 8) return base + '-et-un'
    if (u === 11 && t === 6) return base + '-et-onze'
    return base + '-' + numberToFrench(u)
  }
  if (n < 1000) {
    const h = Math.floor(n / 100)
    const r = n % 100
    const head = h === 1 ? 'cent' : UNITS[h] + '-cent'
    return r ? head + '-' + numberToFrench(r) : head
  }
  const k = Math.floor(n / 1000)
  const r = n % 1000
  const head = k === 1 ? 'mille' : numberToFrench(k) + '-mille'
  return r ? head + '-' + numberToFrench(r) : head
}

export function stripAccents(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '')
}

/** Découpe une chaîne libre en sous-mots normalisés. */
export function normalizeWords(input: string): string[] {
  const out: string[] = []
  const lowered = input
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .replace(/(\d)[\s.](?=\d{3}\b)/g, '$1') // « 1 000 » → « 1000 »
  for (const raw of lowered.split(/[\s\-'’‘`]+/)) {
    const digits = raw.match(/^\d+$/) ? raw : null
    if (digits) {
      const n = Number(digits)
      if (n < 10000) {
        out.push(...numberToFrench(n).split('-'))
        continue
      }
    }
    const clean = raw.replace(/[^a-zàâäéèêëîïôöùûüÿç0-9]/g, '')
    if (clean) out.push(clean)
  }
  return out
}

/** Transforme un texte annoté en mots affichables. */
export function parseText(raw: string): Word[] {
  const words: Word[] = []
  const pieces = raw.replace(/\s+/g, ' ').trim().split(' ')
  let pendingPrefix = ''
  for (const piece of pieces) {
    if (piece === '|') {
      const last = words[words.length - 1]
      if (last) {
        last.breathAfter = true
        last.pauseAfter = Math.max(last.pauseAfter, 0.6)
      }
      continue
    }
    // Guillemets ou tirets isolés : on les colle au mot suivant.
    if (/^[«“—–-]$/.test(piece)) {
      pendingPrefix += piece + ' '
      continue
    }
    if (/^[»”:;!?.,…]+$/.test(piece) && words.length) {
      const last = words[words.length - 1]
      last.display += ' ' + piece
      last.pauseAfter = Math.max(last.pauseAfter, pauseFor(piece))
      continue
    }
    const display = pendingPrefix + piece.replace(/[{}]/g, '')
    const parts = normalizeWords(display)
    pendingPrefix = ''
    words.push({
      display,
      parts,
      scored: !/[{}]/.test(piece) && parts.length > 0,
      pauseAfter: pauseFor(display),
      breathAfter: false,
    })
  }
  return words
}

function pauseFor(display: string): number {
  if (/[.!?…]["»”]?$/.test(display)) return 0.7
  if (/[:;]["»”]?$/.test(display)) return 0.45
  if (/,["»”]?$/.test(display)) return 0.3
  return 0
}

/** Sous-mots notés du texte, chacun relié à son mot affiché. */
export function expectedTokens(words: Word[]): Token[] {
  const tokens: Token[] = []
  words.forEach((w, i) => {
    if (!w.scored) return
    for (const p of w.parts) tokens.push({ norm: p, word: i })
  })
  return tokens
}

/**
 * Clé phonétique grossière du français : rapproche les homophones
 * (« vert », « verre », « vers » → « ver ») pour ne pas pénaliser
 * une orthographe choisie par la dictée.
 */
export function phoneticKey(word: string): string {
  let s = stripAccents(word)
  s = s
    .replace(/ph/g, 'f')
    .replace(/qu/g, 'k')
    .replace(/gu(?=[eiy])/g, 'g')
    .replace(/ç/g, 's')
    .replace(/c(?=[eiy])/g, 's')
    .replace(/c/g, 'k')
    .replace(/ge(?=[aou])/g, 'j')
    .replace(/g(?=[eiy])/g, 'j')
    .replace(/eaux?|aux?|au/g, 'o')
    .replace(/(ain|ein|in|im|yn)(?![aeiouymn])/g, '1')
    .replace(/(an|am|en|em)(?![aeiouymn])/g, '2')
    .replace(/(on|om)(?![aeiouymn])/g, '3')
    .replace(/oi/g, 'wa')
    .replace(/ou/g, 'u')
    .replace(/ai|ei|ez$|et$/g, 'e')
    .replace(/(.{4})er$/, '$1e')
    .replace(/h/g, '')
    .replace(/y/g, 'i')
    .replace(/(.)\1+/g, '$1')
  // Lettres finales muettes.
  s = s.replace(/(ent|es|e|s|t|d|x|p)$/, '')
  return s || word
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0
  if (!a.length) return b.length
  if (!b.length) return a.length
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
    prev = cur
  }
  return prev[b.length]
}

const simCache = new Map<string, number>()

/** Ressemblance entre deux mots normalisés, de 0 à 1. */
export function similarity(a: string, b: string): number {
  if (a === b) return 1
  const key = a + '|' + b
  const cached = simCache.get(key)
  if (cached !== undefined) return cached
  let s: number
  const pa = stripAccents(a)
  const pb = stripAccents(b)
  if (pa === pb) s = 0.95
  else {
    const ka = phoneticKey(a)
    const kb = phoneticKey(b)
    if (ka === kb) s = 0.9
    else {
      const ratio = (x: string, y: string) => 1 - levenshtein(x, y) / Math.max(x.length, y.length)
      s = Math.max(ratio(pa, pb), ratio(ka, kb) - 0.05)
      // Les mots très courts doivent être identiques pour compter.
      if (Math.min(pa.length, pb.length) <= 2) s = Math.min(s, 0.5)
    }
  }
  if (simCache.size > 20000) simCache.clear()
  simCache.set(key, s)
  return s
}

export const MATCH_THRESHOLD = 0.67
export const OK_THRESHOLD = 0.85

export function countWords(text: string): number {
  return normalizeWords(text).length
}

/** Nombre approximatif de syllabes prononcées (groupes de voyelles, e muet final). */
export function countSyllables(word: string): number {
  const w = word.toLowerCase()
  const groups = w.match(/[aeiouyàâäéèêëîïôöùûüÿœæ]+/g)
  let n = groups ? groups.length : 0
  if (n > 1 && /[^aeiouyàâäéèêëîïôöùûüÿ]es?$/.test(w)) n--
  return n
}
