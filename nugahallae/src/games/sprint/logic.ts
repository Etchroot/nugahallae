import type { Piece } from '../../domain/pieces'

export type Foot = 'L' | 'R'

export const STEPS = 50
export const STEP_M = 2
export const GOAL_M = STEPS * STEP_M
/** 한 사람의 상한 */
export const MAX_MS = 30000
/** 상한까지 못 들어온 사람은 남은 걸음마다 이만큼 늦은 것으로 친다 */
const LATE_STEP_MS = 1000

export interface Run {
  steps: number
  /** 마지막으로 인정된 발 */
  last: Foot | null
}

export interface SprintRecord {
  piece: Piece
  /** 도착 시간(ms). 못 들어왔으면 상한 + 남은 걸음 벌점 */
  ms: number
  steps: number
}

export const START: Run = { steps: 0, last: null }

/** 발을 한 번 누른 결과. 같은 발을 연달아 누르면 그대로다 */
export function press(run: Run, foot: Foot): Run {
  if (run.steps >= STEPS || run.last === foot) return run
  return { steps: run.steps + 1, last: foot }
}

export function meters(run: Run): number {
  return run.steps * STEP_M
}

export function progress(run: Run): number {
  return Math.min(1, run.steps / STEPS)
}

export function isGoal(run: Run): boolean {
  return run.steps >= STEPS
}

export function makeRecord(piece: Piece, elapsedMs: number): SprintRecord {
  return { piece, ms: Math.round(elapsedMs), steps: STEPS }
}

export function makeTimeoutRecord(piece: Piece, steps: number): SprintRecord {
  return { piece, ms: MAX_MS + (STEPS - steps) * LATE_STEP_MS, steps }
}

const seconds = (ms: number) => (ms / 1000).toFixed(2)

export function recordText(r: SprintRecord): string {
  return r.steps >= STEPS ? `${seconds(r.ms)}초` : `${r.steps * STEP_M}m (시간 초과)`
}

export function whyText(r: SprintRecord): string {
  return r.steps >= STEPS
    ? `${seconds(r.ms)}초로 가장 늦게 도착`
    : `${r.steps * STEP_M}m에서 시간 종료`
}
