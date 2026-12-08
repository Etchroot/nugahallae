import type { Rng } from '../../domain/rng'

/** 두 글자 낱말이 많이 나오는 초성 조합 */
export const PAIRS: readonly string[] = [
  'ㄱㅅ',
  'ㅇㄹ',
  'ㅅㅈ',
  'ㄱㅈ',
  'ㅇㅈ',
  'ㅅㄱ',
  'ㄱㄱ',
  'ㅇㅇ',
  'ㅂㅅ',
  'ㅈㅅ',
  'ㅁㅅ',
  'ㄴㅁ',
  'ㅂㄹ',
  'ㅅㄹ',
  'ㄱㄹ',
  'ㅇㄱ',
  'ㅈㄱ',
  'ㄷㄹ',
  'ㅁㄹ',
  'ㅂㅈ',
  'ㅎㄱ',
  'ㅊㄱ',
  'ㅅㅅ',
  'ㅇㅅ',
  'ㄱㅂ',
  'ㅈㄹ',
  'ㄴㄹ',
  'ㅂㄱ',
  'ㅁㄱ',
  'ㅎㅅ',
  'ㅅㅁ',
  'ㄷㅈ',
  'ㅇㅁ',
  'ㅊㅅ',
  'ㅍㄷ',
]

export const START_MS = 8000
export const STEP_MS = 1000
export const MIN_MS = 4000

/** 한 바퀴 돌 때마다 1초씩 줄고 4초에서 멈춘다. lap은 0부터 */
export function limitFor(lap: number): number {
  return Math.max(MIN_MS, START_MS - STEP_MS * Math.max(0, lap))
}

/** 지금까지 넘어간 차례 수로 몇 바퀴째인지(0부터) */
export function lapOf(turns: number, players: number): number {
  return Math.floor(turns / players)
}

/** 초성 조합 고르기. exclude와 같은 것은 피한다 */
export function pickPair(rng: Rng, exclude = -1): number {
  const pool = PAIRS.map((_, i) => i).filter((i) => i !== exclude)
  return pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))]
}
