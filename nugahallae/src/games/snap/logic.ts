import type { Rng } from '../../domain/rng'

export const FRUITS = ['🍎', '🍋', '🍇', '🍊', '🍓'] as const
/** 카드가 바뀌는 간격 */
export const FLIP_MS = 1000
/** 같은 그림이 나온 뒤 칠 수 있는 시간 */
export const LIMIT_MS = 2000
export const MATCH_MIN = 3
export const MATCH_MAX = 8

export type Pair = readonly [number, number]

function randIndex(length: number, rng: Rng): number {
  return Math.min(length - 1, Math.floor(rng() * length))
}

/** 같은 그림이 처음 나오는 바뀜 번호(3~8번째) */
export function firstMatchFlip(rng: Rng): number {
  return MATCH_MIN + randIndex(MATCH_MAX - MATCH_MIN + 1, rng)
}

/**
 * 다음 카드 두 장(FRUITS 번호). match면 같은 그림, 아니면 반드시 다른 그림.
 * 바뀐 것이 보이도록 직전 쌍과 똑같은 쌍은 피한다.
 */
export function nextPair(rng: Rng, prev: Pair | null, match: boolean): Pair {
  const k = FRUITS.length
  let a = randIndex(k, rng)
  if (match) {
    if (prev && prev[0] === a && prev[1] === a) a = (a + 1) % k
    return [a, a]
  }
  let b = (a + 1 + randIndex(k - 1, rng)) % k
  if (prev && prev[0] === a && prev[1] === b) {
    a = (a + 1) % k
    if (a === b) b = (b + 1) % k
  }
  return [a, b]
}

export interface Hit {
  index: number
  at: number
}

export interface SnapResult {
  loser: number
  kind: 'missed' | 'last'
  /** 후보(못 친 사람들, 또는 같은 순간 가장 늦게 친 사람들) */
  group: number[]
}

/** 못 친 사람이 있으면 그중 한 명, 모두 쳤으면 가장 늦게 친 사람(같은 시각이면 그중 rng). */
export function judgeSnap(hits: Hit[], n: number, rng: Rng): SnapResult {
  const done = new Set(hits.map((h) => h.index))
  const missed: number[] = []
  for (let i = 0; i < n; i++) if (!done.has(i)) missed.push(i)
  if (missed.length > 0) return { loser: missed[randIndex(missed.length, rng)], kind: 'missed', group: missed }
  const latest = Math.max(...hits.map((h) => h.at))
  const group = hits.filter((h) => h.at === latest).map((h) => h.index)
  return { loser: group[randIndex(group.length, rng)], kind: 'last', group }
}
