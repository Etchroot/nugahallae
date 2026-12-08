import type { Piece } from '../../domain/pieces'
import type { Rng } from '../../domain/rng'

/** 핀 줄 수 */
export const ROWS = 6
/** 아래 칸 수 = 위 출발 자리 수 */
export const BINS = 7
/** 한 사람이 떨어뜨리는 횟수 */
export const DROPS = 2
/** 한 줄 내려오는 시간 */
export const STEP_MS = 150
/** 가로 위치는 반 칸 단위(0~12). 칸 b의 가운데는 2b */
export const MAX_X = (BINS - 1) * 2

export interface PegsRecord {
  piece: Piece
  total: number
}

/** 칸 점수 1~5점. 시작할 때 한 번 정해 모두에게 같게 쓴다 */
export function makeScores(rng: Rng): number[] {
  return Array.from({ length: BINS }, () => 1 + Math.min(4, Math.floor(rng() * 5)))
}

/**
 * 출발 자리(0~6)에서 떨어지는 경로. 핀 한 줄마다 50%로 반 칸씩 좌우로 튕긴다.
 * 판 가장자리에서는 안쪽으로만 튕긴다. 돌려주는 값은 줄마다의 가로 위치(길이 ROWS + 1).
 */
export function dropPath(start: number, rng: Rng): number[] {
  let x = Math.max(0, Math.min(BINS - 1, Math.round(start))) * 2
  const path = [x]
  for (let r = 0; r < ROWS; r++) {
    let dir = rng() < 0.5 ? -1 : 1
    if (x <= 0) dir = 1
    if (x >= MAX_X) dir = -1
    x += dir
    path.push(x)
  }
  return path
}

/** 경로가 끝나는 칸(0~6) */
export function binOf(path: number[]): number {
  return path[path.length - 1] / 2
}

/** 줄 r(0부터)의 핀 가로 위치들: 줄마다 반 칸씩 엇갈린다 */
export function pinsOfRow(r: number): number[] {
  const out: number[] = []
  for (let x = r % 2; x <= MAX_X; x += 2) out.push(x)
  return out
}

export function recordText(r: PegsRecord): string {
  return `${r.total}점`
}

export function whyText(r: PegsRecord): string {
  return `합 ${r.total}점, 가장 낮음`
}
