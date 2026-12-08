import type { Piece } from '../../domain/pieces'

/** 블록 하나. 무대 너비를 1로 본 왼쪽 끝 위치와 폭 */
export interface Block {
  x: number
  w: number
}

export interface StackRecord {
  piece: Piece
  floors: number
}

export const MAX_FLOORS = 20
/** 한 사람의 제한 시간. 지나면 그때까지 쌓은 층수가 기록 */
export const LIMIT_MS = 30000
/** 새 블록이 나온 직후의 입력은 받지 않는다(연달아 눌려 바로 떨어지는 것 방지) */
export const DROP_LOCK_MS = 150
/** 이만큼 이내로 맞추면 딱 맞은 것으로 보고 폭을 줄이지 않는다 */
export const SNAP = 0.012
/** 이보다 좁게 겹치면 겹치지 않은 것으로 본다 */
export const MIN_OVERLAP = 0.005
/** 맨 아래 받침 블록 */
export const BASE: Block = { x: 0.3, w: 0.4 }

/** 쌓은 층수 → 블록이 움직이는 빠르기(1초에 무대 너비의 몇 배). 층마다 조금 빨라진다 */
export function speedOf(floors: number): number {
  return 0.5 + 0.035 * Math.max(0, floors)
}

/**
 * 블록이 나온 뒤 경과 시간 → 왼쪽 끝 위치. 무대 양 끝 사이를 같은 빠르기로 오간다.
 * 짝수 층은 왼쪽 끝에서, 홀수 층은 오른쪽 끝에서 출발한다.
 */
export function movingX(w: number, floors: number, elapsedMs: number): number {
  const span = 1 - w
  if (span <= 0) return 0
  const u = ((elapsedMs / 1000) * speedOf(floors)) / span
  const m = ((u % 2) + 2) % 2
  const tri = m <= 1 ? m : 2 - m
  return span * (floors % 2 === 0 ? tri : 1 - tri)
}

/** 폭이 top과 같은 블록을 x에 떨어뜨린다. 겹치는 부분만 남고, 겹치지 않으면 null */
export function land(top: Block, x: number): Block | null {
  if (Math.abs(x - top.x) <= SNAP) return { x: top.x, w: top.w }
  const left = Math.max(top.x, x)
  const right = Math.min(top.x + top.w, x + top.w)
  const w = right - left
  if (w < MIN_OVERLAP) return null
  return { x: left, w }
}

export function recordText(r: StackRecord): string {
  return `${r.floors}층`
}

export function whyText(r: StackRecord): string {
  return `${r.floors}층으로 가장 낮음`
}
