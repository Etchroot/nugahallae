import type { Piece } from '../../domain/pieces'
import type { Rng } from '../../domain/rng'

/** 무대 크기(가상 단위). 화면에서는 비율로 그린다 */
export const FIELD_W = 300
export const FIELD_H = 300
export const MAX_MS = 30000
export const PLAYER_Y = 268
export const PLAYER_R = 16
export const ROCK_R = 13
/** 겉보기보다 살짝 너그럽게 판정한다 */
const HIT_SCALE = 0.85
const FIRST_MS = 700
const GAP_START_MS = 700
const GAP_END_MS = 230
const SPEED_START = 0.14
const SPEED_END = 0.33

export interface Rock {
  /** 떨어지기 시작하는 시각(ms) */
  at: number
  /** 가로 위치(중심) */
  x: number
  /** 떨어지는 속도(단위/ms) */
  speed: number
}

export interface DodgeRecord {
  piece: Piece
  ms: number
}

/** 돌 일정: 뒤로 갈수록 간격이 좁아지고 빨라진다 */
export function makeRocks(rng: Rng): Rock[] {
  const out: Rock[] = []
  let t = FIRST_MS
  while (t < MAX_MS) {
    const p = t / MAX_MS
    out.push({
      at: Math.round(t),
      x: ROCK_R + rng() * (FIELD_W - 2 * ROCK_R),
      speed: (SPEED_START + (SPEED_END - SPEED_START) * p) * (0.85 + 0.3 * rng()),
    })
    t += (GAP_START_MS + (GAP_END_MS - GAP_START_MS) * p) * (0.7 + 0.6 * rng())
  }
  return out
}

/** 사람마다 가로 위치만 새로 뽑는다. 나오는 시각·속도는 그대로라 난이도는 같고, 앞사람 판을 외울 수 없다 */
export function rerollX(rocks: Rock[], rng: Rng): Rock[] {
  return rocks.map((r) => ({ ...r, x: ROCK_R + rng() * (FIELD_W - 2 * ROCK_R) }))
}

/** 그 시각의 돌 세로 위치(중심). 아직 안 나왔으면 null */
export function rockY(rock: Rock, elapsedMs: number): number | null {
  if (elapsedMs < rock.at) return null
  return -ROCK_R + rock.speed * (elapsedMs - rock.at)
}

export function clampPlayerX(x: number): number {
  return Math.min(FIELD_W - PLAYER_R, Math.max(PLAYER_R, x))
}

/** 돌 하나와 내 동물이 부딪혔는지 */
export function collides(rock: Rock, elapsedMs: number, playerX: number): boolean {
  const y = rockY(rock, elapsedMs)
  if (y === null) return false
  const dx = rock.x - playerX
  const dy = y - PLAYER_Y
  const reach = (ROCK_R + PLAYER_R) * HIT_SCALE
  return dx * dx + dy * dy < reach * reach
}

export function anyHit(rocks: Rock[], elapsedMs: number, playerX: number): boolean {
  return rocks.some((r) => collides(r, elapsedMs, playerX))
}

/** 지금 화면에 보이는 돌들 */
export function visibleRocks(rocks: Rock[], elapsedMs: number): { i: number; x: number; y: number }[] {
  const out: { i: number; x: number; y: number }[] = []
  rocks.forEach((r, i) => {
    const y = rockY(r, elapsedMs)
    if (y !== null && y < FIELD_H + ROCK_R) out.push({ i, x: r.x, y })
  })
  return out
}

export function makeRecord(piece: Piece, elapsedMs: number): DodgeRecord {
  return { piece, ms: Math.min(MAX_MS, Math.max(0, Math.round(elapsedMs))) }
}

const seconds = (ms: number) => (ms / 1000).toFixed(2)

export function recordText(r: DodgeRecord): string {
  return r.ms >= MAX_MS ? `${seconds(r.ms)}초 (끝까지 버팀)` : `${seconds(r.ms)}초`
}

export function whyText(r: DodgeRecord): string {
  return `${seconds(r.ms)}초로 가장 짧게 버팀`
}
