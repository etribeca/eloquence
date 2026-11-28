import { MATCH_THRESHOLD, OK_THRESHOLD, similarity, type Token, type Word } from './text.ts'

export type WordStatus = 'ok' | 'approx' | 'missed' | 'unread' | 'skip'

export interface Alignment {
  /** Statut de chaque mot affiché. */
  status: WordStatus[]
  /** Index du dernier mot affiché atteint (-1 si rien). */
  position: number
  /** Proportion des mots notés lus clairement (0 à 1), sur la partie lue. */
  clarity: number
  /** Nombre de mots affichés lus (jusqu'à la position). */
  wordsRead: number
}

interface Pair {
  e: number
  score: number
}

/**
 * Alignement pondéré (plus longue sous-séquence commune, avec ressemblance
 * approximative) entre les sous-mots attendus et les sous-mots reconnus.
 */
function alignTokens(expected: Token[], heard: string[]): Pair[] {
  const n = expected.length
  const m = heard.length
  if (!n || !m) return []
  const dp: Float32Array[] = Array.from({ length: n + 1 }, () => new Float32Array(m + 1))
  for (let i = 1; i <= n; i++) {
    const row = dp[i]
    const up = dp[i - 1]
    const e = expected[i - 1].norm
    for (let j = 1; j <= m; j++) {
      let best = up[j] > row[j - 1] ? up[j] : row[j - 1]
      const s = similarity(e, heard[j - 1])
      if (s >= MATCH_THRESHOLD && up[j - 1] + s > best) best = up[j - 1] + s
      row[j] = best
    }
  }
  // Remontée : en cas d'égalité on saute d'abord un mot attendu, ce qui
  // rattache les mots entendus au plus tôt dans le texte.
  const pairs: Pair[] = []
  let i = n
  let j = m
  while (i > 0 && j > 0) {
    const cur = dp[i][j]
    if (cur === dp[i - 1][j]) {
      i--
    } else if (cur === dp[i][j - 1]) {
      j--
    } else {
      pairs.push({ e: i - 1, score: similarity(expected[i - 1].norm, heard[j - 1]) })
      i--
      j--
    }
  }
  return pairs.reverse()
}

export function align(words: Word[], expected: Token[], heard: string[]): Alignment {
  const pairs = alignTokens(expected, heard)
  const tokenScore = new Float32Array(expected.length)
  for (const p of pairs) tokenScore[p.e] = p.score

  // Position : dernier mot attendu reconnu, en ignorant un petit mot isolé
  // trop loin devant (souvent un « de » ou « la » rattaché au hasard).
  let lastToken = -1
  for (let k = pairs.length - 1; k >= 0; k--) {
    const p = pairs[k]
    const prev = pairs[k - 1]
    const isolated = prev && p.e - prev.e > 4 && expected[p.e].norm.length <= 3
    if (!isolated || k === 0) {
      lastToken = p.e
      break
    }
  }
  const position = lastToken >= 0 ? expected[lastToken].word : -1

  // Score par mot affiché : moyenne de ses sous-mots.
  const perWord = new Map<number, number[]>()
  expected.forEach((t, k) => {
    const list = perWord.get(t.word) ?? []
    list.push(tokenScore[k])
    perWord.set(t.word, list)
  })

  let scoredCount = 0
  let clearSum = 0
  const status: WordStatus[] = words.map((w, idx) => {
    if (!w.scored) return 'skip'
    if (idx > position) return 'unread'
    const scores = perWord.get(idx) ?? [0]
    const avg = scores.reduce((a, b) => a + b, 0) / scores.length
    scoredCount++
    if (avg >= OK_THRESHOLD) {
      clearSum += 1
      return 'ok'
    }
    if (avg >= MATCH_THRESHOLD * 0.75) {
      clearSum += 0.5
      return 'approx'
    }
    return 'missed'
  })

  return {
    status,
    position,
    clarity: scoredCount ? clearSum / scoredCount : 0,
    wordsRead: position + 1,
  }
}
