import type { Piece } from '../../domain/pieces'
import type { Rng } from '../../domain/rng'

export const HOLES = 9
export const DURATION_MS = 10000
/** 두더지가 나와 있는 시간 */
export const SHOW_MS = 700
const FIRST_MS = 500
const GAP_MIN_MS = 760
const GAP_SPREAD_MS = 200
const DOUBLE_RATE = 0.4

export interface Mole {
  /** 나오는 시각(시작 기준 ms) */
  at: number
  /** 구멍 번호 0~8 */
  hole: number
}

export interface WhackRecord {
  piece: Piece
  n: number
}

const pickHole = (rng: Rng) => Math.min(HOLES - 1, Math.floor(rng() * HOLES))

/** 등장 일정: 한 번에 1~2마리, 앞 무리가 들어간 뒤에 다음 무리가 나온다 */
export function makeSchedule(rng: Rng): Mole[] {
  const out: Mole[] = []
  let t = FIRST_MS
  while (t + SHOW_MS <= DURATION_MS) {
    const first = pickHole(rng)
    out.push({ at: t, hole: first })
    if (rng() < DOUBLE_RATE) {
      const step = 1 + Math.min(HOLES - 2, Math.floor(rng() * (HOLES - 1)))
      out.push({ at: t, hole: (first + step) % HOLES })
    }
    t += Math.round(GAP_MIN_MS + rng() * GAP_SPREAD_MS)
  }
  return out
}

/** 빈 구멍을 누르면 깎이는 마릿수. 구멍 9개를 마구 두드리면 손해가 되게 잡는 것과 같은 1마리 */
export const MISS_PENALTY = 1

/** 누른 뒤의 점수: 잡으면 +1, 빈 구멍이면 -1(0 아래로는 안 내려간다) */
export function scoreAfter(score: number, hit: boolean): number {
  return hit ? score + 1 : Math.max(0, score - MISS_PENALTY)
}

export function isUp(m: Mole, elapsedMs: number): boolean {
  return elapsedMs >= m.at && elapsedMs < m.at + SHOW_MS
}

/** 지금 나와 있는(아직 안 잡힌) 두더지의 일정 번호들 */
export function visibleAt(schedule: Mole[], elapsedMs: number, caught: ReadonlySet<number>): number[] {
  const out: number[] = []
  schedule.forEach((m, i) => {
    if (!caught.has(i) && isUp(m, elapsedMs)) out.push(i)
  })
  return out
}

/** 그 구멍을 눌렀을 때 잡히는 두더지의 일정 번호. 빈 구멍이면 -1 */
export function hitIndex(
  schedule: Mole[],
  elapsedMs: number,
  hole: number,
  caught: ReadonlySet<number>,
): number {
  return schedule.findIndex((m, i) => m.hole === hole && !caught.has(i) && isUp(m, elapsedMs))
}

export function recordText(r: WhackRecord): string {
  return `${r.n}마리`
}

export function whyText(r: WhackRecord): string {
  return `${r.n}마리로 가장 적음`
}
