import type { Piece } from '../../domain/pieces'
import type { Rng } from '../../domain/rng'

export const CUP_COUNT = 3
export const MAX_STAGE = 8

/** 자리 두 곳(0=왼쪽, 1=가운데, 2=오른쪽)의 컵을 맞바꾼다 */
export type Swap = readonly [number, number]

export interface Stage {
  /** 공이 든 컵 번호(= 섞기 전 자리) */
  ball: number
  swaps: Swap[]
  /** 교환 한 번에 걸리는 시간 */
  ms: number
}

export interface CupsRecord {
  piece: Piece
  cleared: number
  /** 마지막으로 컵을 고르는 데 걸린 시간. 맞힌 단계가 같을 때만 쓴다 */
  pickMs: number
}

const PAIRS: readonly Swap[] = [
  [0, 1],
  [1, 2],
  [0, 2],
]

/** 단계(1부터)별 교환 횟수: 3, 4, 5 … */
export function swapCount(stage: number): number {
  return 2 + stage
}

/** 단계(1부터)별 교환 한 번의 시간: 조금씩 빨라진다 */
export function swapMs(stage: number): number {
  return Math.max(200, 420 - (stage - 1) * 30)
}

const pickInt = (rng: Rng, n: number) => Math.min(n - 1, Math.floor(rng() * n))

/** 한 사람이 풀 모든 단계의 문제를 미리 만든다. 같은 두 자리를 연달아 바꾸지 않는다 */
export function makeStages(rng: Rng): Stage[] {
  const stages: Stage[] = []
  for (let stage = 1; stage <= MAX_STAGE; stage++) {
    const ball = pickInt(rng, CUP_COUNT)
    const swaps: Swap[] = []
    let prev = -1
    for (let i = 0; i < swapCount(stage); i++) {
      let k = pickInt(rng, PAIRS.length)
      if (k === prev) k = (k + 1) % PAIRS.length
      swaps.push(PAIRS[k])
      prev = k
    }
    stages.push({ ball, swaps, ms: swapMs(stage) })
  }
  return stages
}

/**
 * 사람마다 새 문제. 단계별 교환 횟수·속도는 단계로 정해지므로 난이도는 모두 같고,
 * 앞사람 화면에서 본 정답 자리는 쓸 수 없다.
 */
export function makeStageSets(people: number, rng: Rng): Stage[][] {
  return Array.from({ length: people }, () => makeStages(rng))
}

/** 고르는 데 걸린 시간이 순위에 반영되는 한도 */
export const PICK_CAP_MS = 60000

/**
 * 클수록 좋은 기록. 맞힌 단계가 먼저이고, 같으면 마지막에 빨리 고른 쪽이 앞선다
 * (0~8단계 정수뿐이면 인원이 많을 때 꼴찌 동점이 잦아 무작위로 정해지던 것을 줄인다).
 */
export function scoreOf(r: CupsRecord): number {
  return r.cleared - Math.min(PICK_CAP_MS, Math.max(0, r.pickMs)) / (PICK_CAP_MS + 1)
}

/** 앞에서부터 k번 교환한 뒤 각 컵이 있는 자리. 결과[컵 번호] = 자리 */
export function slotsAfter(swaps: readonly Swap[], k: number): number[] {
  const slots = Array.from({ length: CUP_COUNT }, (_, i) => i)
  for (let i = 0; i < Math.min(k, swaps.length); i++) {
    const [a, b] = swaps[i]
    const ca = slots.indexOf(a)
    const cb = slots.indexOf(b)
    slots[ca] = b
    slots[cb] = a
  }
  return slots
}

export const SLOT_NAMES = ['왼쪽', '가운데', '오른쪽'] as const

export function recordText(r: CupsRecord): string {
  return `${r.cleared}단계 (${(r.pickMs / 1000).toFixed(1)}초)`
}

export function whyText(r: CupsRecord): string {
  return r.cleared === 0 ? '한 번도 못 맞힘' : `${r.cleared}단계까지만 맞힘`
}
