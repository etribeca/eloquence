import type { Word } from './text.ts'

// --- Guide lumineux : à quel moment chaque mot devrait être lu. ---

/** Instant (s) où chaque mot devrait être lu, plus l'instant de fin. */
export function pacerSchedule(words: Word[], wpm: number): number[] {
  const total = (words.length * 60) / wpm
  const pauseTotal = words.reduce((a, w) => a + w.pauseAfter, 0)
  const budget = Math.max(total - pauseTotal, words.length * 0.2)
  const weights = words.map((w) => 0.55 + 0.065 * w.display.replace(/[^\p{L}]/gu, '').length)
  const sumW = weights.reduce((a, b) => a + b, 0)
  const times: number[] = []
  let t = 0
  words.forEach((w, i) => {
    times.push(t)
    t += (budget * weights[i]) / sumW + w.pauseAfter
  })
  times.push(t)
  return times
}

export function pacerIndexAt(schedule: number[], t: number): number {
  let lo = 0
  let hi = schedule.length - 2
  if (t < 0) return -1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (schedule[mid] <= t) lo = mid
    else hi = mid - 1
  }
  return lo
}

