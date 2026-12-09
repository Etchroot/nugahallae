import type { Piece } from '../../domain/pieces'
import type { Rng } from '../../domain/rng'

export const COLS = 8
export const ROWS = 10
export const CELL_COUNT = COLS * ROWS
export const LIMIT_MS = 30000
/** 시간 안에 못 지운 칸 하나가 기록에 더하는 시간 */
export const LEFT_PENALTY_MS = 1000
/** 얼룩 진하기 단계 수(그림용) */
export const STAIN_LEVELS = 3

export interface WipeRecord {
  piece: Piece
  /** 다 지우는 데 걸린 시간. 못 지웠으면 LIMIT_MS */
  ms: number
  /** 남은 칸 수 */
  left: number
}

/** 칸마다 얼룩 진하기(0~STAIN_LEVELS-1). 모두에게 같은 창문을 준다 */
export function makeStains(rng: Rng): number[] {
  return Array.from({ length: CELL_COUNT }, () => Math.min(STAIN_LEVELS - 1, Math.floor(rng() * STAIN_LEVELS)))
}

/** 창문 안의 위치(0~1) → 칸 번호. 창문 밖이면 -1 */
export function cellAt(x: number, y: number): number {
  if (!(x >= 0 && x < 1 && y >= 0 && y < 1)) return -1
  return Math.floor(y * ROWS) * COLS + Math.floor(x * COLS)
}

/** 두 점 사이를 지나는 칸들(빠르게 문질러도 건너뛰는 칸이 없게 반 칸 간격으로 훑는다) */
export function cellsOnPath(x0: number, y0: number, x1: number, y1: number): number[] {
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0) * COLS, Math.abs(y1 - y0) * ROWS) * 2))
  const out: number[] = []
  for (let i = 0; i <= steps; i++) {
    const c = cellAt(x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps)
    if (c >= 0 && !out.includes(c)) out.push(c)
  }
  return out
}

export function makeRecord(piece: Piece, ms: number, left: number): WipeRecord {
  if (left > 0) return { piece, ms: LIMIT_MS, left }
  return { piece, ms: Math.min(LIMIT_MS, Math.round(ms)), left: 0 }
}

/** 클수록 나쁜 기록 */
export function scoreOf(r: WipeRecord): number {
  return r.ms + r.left * LEFT_PENALTY_MS
}

export function secText(ms: number): string {
  return `${(ms / 1000).toFixed(2)}초`
}

export function recordText(r: WipeRecord): string {
  // 남은 칸은 칸당 1초로 더해 한 단위(초)로 보여 준다
  return r.left > 0 ? `${Math.round(scoreOf(r) / 1000)}초 (${r.left}칸 남음)` : secText(r.ms)
}

export function whyText(r: WipeRecord): string {
  return r.left > 0 ? `${r.left}칸 못 지움` : `${secText(r.ms)}로 가장 느림`
}
