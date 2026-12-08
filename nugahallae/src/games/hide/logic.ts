import type { Rng } from '../../domain/rng'

export const SPOTS = [
  { name: '옷장', emoji: '🗄️' },
  { name: '침대 밑', emoji: '🛏️' },
  { name: '커튼 뒤', emoji: '🪟' },
  { name: '상자', emoji: '📦' },
  { name: '문 뒤', emoji: '🚪' },
] as const

/** 술래가 한 곳을 여는 간격 */
export const OPEN_MS = 800

/** 술래가 여는 순서(숨을 곳 번호를 무작위로 섞은 것) */
export function openOrder(rng: Rng, count = SPOTS.length): number[] {
  const list = Array.from({ length: count }, (_, i) => i)
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rng() * (i + 1)))
    ;[list[i], list[j]] = [list[j], list[i]]
  }
  return list
}

export interface SeekPlan {
  /** 여는 순서 전체 */
  sequence: number[]
  /** 몇 번째로 연 곳에서 찾았는가(1부터) */
  foundStep: number
  /** 찾은 곳 */
  spot: number
  /** 그곳에 숨은 사람들 */
  hiders: number[]
  loser: number
}

/** picks[i] = i번째 사람이 숨은 곳. 순서대로 열어 처음 사람이 나온 곳에서 끝난다(여럿이면 그중 rng). */
export function seek(picks: number[], sequence: number[], rng: Rng): SeekPlan {
  for (let k = 0; k < sequence.length; k++) {
    const spot = sequence[k]
    const hiders = picks.flatMap((p, i) => (p === spot ? [i] : []))
    if (hiders.length === 0) continue
    const loser = hiders[Math.min(hiders.length - 1, Math.floor(rng() * hiders.length))]
    return { sequence, foundStep: k + 1, spot, hiders, loser }
  }
  throw new RangeError('아무도 숨지 않았어요')
}
