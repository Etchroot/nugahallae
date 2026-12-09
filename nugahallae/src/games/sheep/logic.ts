import type { Piece } from '../../domain/pieces'
import type { Rng } from '../../domain/rng'

export const CROSS_MIN = 9
export const CROSS_MAX = 18
/** 양이 출발하는 시간대. 마지막 양이 다 지나가면 10초쯤 된다 */
export const WINDOW_MS = 8200
/** 붙어서 지나가는 양 사이의 시간 차 */
const PACK_GAP_MS = 150
const PACK_CHANCE = 0.3
export const LANES = 3
/** 가로 위치는 0(왼쪽 끝)~1(오른쪽 끝). 울타리는 가운데 */
export const FENCE_X = 0.5
const OFF = 0.08
/** 되돌아가는 양이 멈칫하는 자리 */
export const TURN_X = 0.36
const HOP_HALF_WIDTH = 0.1
export const START_GUESS = 12
export const MAX_GUESS = 40

export interface Sheep {
  id: number
  /** 출발 시각(ms) */
  at: number
  /** 화면에 머무는 시간(ms) */
  dur: number
  lane: number
  /** 울타리 앞에서 되돌아가는 양 */
  turns: boolean
}

export interface Schedule {
  sheep: Sheep[]
  /** 울타리를 넘은 수 */
  crossed: number
  /** 전체 길이(ms) */
  total: number
}

export interface SheepPos {
  x: number
  /** 울타리를 넘을 때의 뜀 높이 0~1 */
  hop: number
  /** 왼쪽으로 돌아가는 중 */
  back: boolean
}

export interface SheepRecord {
  piece: Piece
  guess: number
  /** 그 사람이 본 양 떼의 정답 */
  answer: number
  err: number
}

const below = (rng: Rng, n: number) => Math.min(n - 1, Math.floor(rng() * n))

/** 사람마다 다른 양 떼. 앞사람 것을 보고 세어 둘 수 없게 한다(마릿수 범위·속도·되돌아가는 양 수는 같은 규칙) */
export function makeSchedules(rng: Rng, people: number): Schedule[] {
  return Array.from({ length: people }, () => makeSchedule(rng))
}

export function makeSchedule(rng: Rng): Schedule {
  const crossed = CROSS_MIN + below(rng, CROSS_MAX - CROSS_MIN + 1)
  const turnCount = 2 + below(rng, 3)
  const n = crossed + turnCount
  const turning = new Set<number>()
  for (let k = 0; k < turnCount; k++) {
    let i = below(rng, n)
    while (turning.has(i)) i = (i + 1) % n
    turning.add(i)
  }
  const gap = WINDOW_MS / n
  const sheep: Sheep[] = []
  for (let i = 0; i < n; i++) {
    const prev = sheep[i - 1]
    const packed = prev !== undefined && rng() < PACK_CHANCE
    sheep.push({
      id: i,
      at: packed ? prev.at + PACK_GAP_MS : i * gap + rng() * gap * 0.6,
      dur: packed ? prev.dur : 1300 + rng() * 400,
      lane: packed ? (prev.lane + 1) % LANES : below(rng, LANES),
      turns: turning.has(i),
    })
  }
  const total = Math.ceil(Math.max(...sheep.map((s) => s.at + s.dur))) + 300
  return { sheep, crossed, total }
}

/** 시각 t(ms)에 그 양이 있는 자리. 화면에 없으면 null */
export function sheepPos(s: Sheep, t: number): SheepPos | null {
  const p = (t - s.at) / s.dur
  if (p < 0 || p > 1) return null
  if (s.turns) {
    const out = p < 0.5
    const k = out ? p / 0.5 : (1 - p) / 0.5
    return { x: -OFF + (TURN_X + OFF) * k, hop: 0, back: !out }
  }
  const x = -OFF + (1 + OFF * 2) * p
  const hop = Math.max(0, 1 - ((x - FENCE_X) / HOP_HALF_WIDTH) ** 2)
  return { x, hop, back: false }
}

export function clampGuess(n: number): number {
  return Math.min(MAX_GUESS, Math.max(0, Math.round(n)))
}

export function makeRecord(piece: Piece, guess: number, crossed: number): SheepRecord {
  return { piece, guess, answer: crossed, err: Math.abs(guess - crossed) }
}

export function recordText(r: SheepRecord): string {
  return `${r.guess}마리 / 정답 ${r.answer}`
}

export function whyText(r: SheepRecord): string {
  return `${r.err}마리 차이`
}
