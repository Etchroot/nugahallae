import type { Piece } from '../../domain/pieces'
import type { Rng } from '../../domain/rng'

export const HITS = 5
export const LIMIT_MS = 30000
export const MIN_STAY_MS = 450
export const MAX_STAY_MS = 800
/** 다음 자리는 지금 자리에서 이만큼(무대 크기 대비) 이상 떨어진다 */
export const MIN_JUMP = 0.35
/** 시간 안에 못 누른 한 번이 기록에 더하는 시간 */
export const MISS_PENALTY_MS = 1000

export interface Step {
  /** 버튼 가운데 위치(0~1) */
  x: number
  y: number
  /** 이 자리에 머무는 구간 [at, until) (시작 후 ms) */
  at: number
  until: number
}

export interface RunawayRecord {
  piece: Piece
  /** 다섯 번 누르는 데 걸린 시간. 못 눌렀으면 LIMIT_MS */
  ms: number
  hits: number
}

/** 30초를 채우는 머무는 시간 목록. 판마다 한 번 뽑아 모두에게 같은 것을 준다(공정) */
export function makeStays(rng: Rng): number[] {
  const stays: number[] = []
  for (let at = 0; at < LIMIT_MS; ) {
    const stay = MIN_STAY_MS + Math.round(rng() * (MAX_STAY_MS - MIN_STAY_MS))
    stays.push(stay)
    at += stay
  }
  return stays
}

/**
 * 한 사람의 자리 순서. 자리는 사람마다 새로 뽑아 앞사람 판을 봐도 미리 댈 수 없고,
 * 머무는 시간(stays)은 넘겨받은 것을 그대로 써서 모두 같다
 */
export function makeSteps(rng: Rng, stays: number[] = makeStays(rng)): Step[] {
  const steps: Step[] = []
  let at = 0
  let px = 0.5
  let py = 0.5
  for (const stay of stays) {
    let x = rng()
    let y = rng()
    for (let tries = 0; tries < 8 && Math.hypot(x - px, y - py) < MIN_JUMP; tries++) {
      x = rng()
      y = rng()
    }
    if (Math.hypot(x - px, y - py) < MIN_JUMP) {
      // rng가 계속 가까운 자리만 주면 반대편으로 보낸다
      x = (px + 0.5) % 1
      y = (py + 0.5) % 1
    }
    steps.push({ x, y, at, until: at + stay })
    at += stay
    px = x
    py = y
  }
  return steps
}

/** 시작 후 ms에 버튼이 있는 자리 번호 */
export function stepIndexAt(steps: Step[], ms: number): number {
  if (ms <= 0) return 0
  for (let i = 0; i < steps.length; i++) if (ms < steps[i].until) return i
  return steps.length - 1
}

export function makeRecord(piece: Piece, ms: number, hits: number): RunawayRecord {
  if (hits < HITS) return { piece, ms: LIMIT_MS, hits }
  return { piece, ms: Math.min(LIMIT_MS, Math.round(ms)), hits: HITS }
}

/** 클수록 나쁜 기록 */
export function scoreOf(r: RunawayRecord): number {
  return r.ms + (HITS - r.hits) * MISS_PENALTY_MS
}

export function secText(ms: number): string {
  return `${(ms / 1000).toFixed(2)}초`
}

export function recordText(r: RunawayRecord): string {
  return r.hits < HITS ? `30초 (${r.hits}번 누름)` : secText(r.ms)
}

export function whyText(r: RunawayRecord): string {
  return r.hits < HITS ? `${r.hits}번만 누름` : `${secText(r.ms)}로 가장 느림`
}
