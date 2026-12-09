export const NUMBERS = [1, 2, 3, 4, 5] as const
/** 공개 표를 먼저 보여 주는 시간(이후 알림 카드 + END_EFFECT_MS). 누가 무엇을 골랐는지 읽을 만큼 2초 */
export const REVEAL_MS = 2000
/** 모두 겹쳤을 때 공개 표를 보여 준 뒤 다시 시작하기까지 */
export const RETRY_MS = 1800

export interface UniqResult {
  /** 벌칙자 자리(order 기준). 모두 겹쳤으면 null */
  loser: number | null
  /** 사람별: 그 수를 혼자 골랐는가 */
  alone: boolean[]
}

/** 혼자만 고른 수 중 가장 작은 수를 고른 사람이 벌칙. 혼자 고른 사람이 없으면 loser는 null. */
export function judgeUniq(picks: number[]): UniqResult {
  const count = new Map<number, number>()
  for (const p of picks) count.set(p, (count.get(p) ?? 0) + 1)
  const alone = picks.map((p) => count.get(p) === 1)
  let loser: number | null = null
  for (let i = 0; i < picks.length; i++) {
    if (alone[i] && (loser === null || picks[i] < picks[loser])) loser = i
  }
  return { loser, alone }
}
