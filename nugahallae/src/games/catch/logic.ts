import type { Piece } from '../../domain/pieces'
import type { Rng } from '../../domain/rng'

/** 무대 크기(가상 단위). 화면에서는 비율로 그린다 */
export const FIELD_W = 300
export const FIELD_H = 300
export const DURATION_MS = 15000
/** 바구니 입구 높이 */
export const BASKET_Y = 262
/** 바구니 폭의 절반 */
export const BASKET_HALF = 32
export const ITEM_R = 13
export const FRUITS = ['🍎', '🍊', '🍇', '🍑'] as const
const FIRST_MS = 500
const GAP_MIN_MS = 420
const GAP_SPREAD_MS = 320
const SPEED_MIN = 0.15
const SPEED_SPREAD = 0.08
const ROCK_RATE = 0.3

export interface Drop {
  /** 떨어지기 시작하는 시각(ms) */
  at: number
  x: number
  /** 단위/ms */
  speed: number
  kind: 'fruit' | 'rock'
  /** 과일 그림 번호 */
  look: number
}

export interface CatchRecord {
  piece: Piece
  n: number
}

/** 바구니 높이에 닿는 시각 */
export function landTime(d: Drop): number {
  return d.at + (BASKET_Y + ITEM_R) / d.speed
}

/** 낙하 일정: 모두 15초 안에 바구니 높이에 닿는다. 첫 번째는 늘 과일 */
export function makeDrops(rng: Rng): Drop[] {
  const out: Drop[] = []
  let t = FIRST_MS
  for (;;) {
    const d: Drop = {
      at: Math.round(t),
      x: ITEM_R + rng() * (FIELD_W - 2 * ITEM_R),
      speed: SPEED_MIN + rng() * SPEED_SPREAD,
      kind: rng() < ROCK_RATE && out.length > 0 ? 'rock' : 'fruit',
      look: Math.min(FRUITS.length - 1, Math.floor(rng() * FRUITS.length)),
    }
    if (landTime(d) > DURATION_MS) break
    out.push(d)
    t += GAP_MIN_MS + rng() * GAP_SPREAD_MS
  }
  return out
}

export function dropY(d: Drop, elapsedMs: number): number | null {
  if (elapsedMs < d.at) return null
  return -ITEM_R + d.speed * (elapsedMs - d.at)
}

export function clampBasketX(x: number): number {
  return Math.min(FIELD_W - BASKET_HALF, Math.max(BASKET_HALF, x))
}

/** 바구니 높이에 닿는 순간 바구니가 그 아래에 있었는지 */
export function isCaught(d: Drop, basketX: number): boolean {
  return Math.abs(d.x - basketX) <= BASKET_HALF
}

export function scoreOf(d: Drop): number {
  return d.kind === 'fruit' ? 1 : -1
}

/** 아직 떨어지는 중이라 화면에 그릴 것들 */
export function visibleDrops(
  drops: Drop[],
  elapsedMs: number,
  caught: ReadonlySet<number>,
): { i: number; x: number; y: number; drop: Drop }[] {
  const out: { i: number; x: number; y: number; drop: Drop }[] = []
  drops.forEach((d, i) => {
    if (caught.has(i)) return
    const y = dropY(d, elapsedMs)
    if (y !== null && y < FIELD_H + ITEM_R) out.push({ i, x: d.x, y, drop: d })
  })
  return out
}

export function recordText(r: CatchRecord): string {
  return `${r.n}점`
}

export function whyText(r: CatchRecord): string {
  return `${r.n}점, 가장 낮음`
}
