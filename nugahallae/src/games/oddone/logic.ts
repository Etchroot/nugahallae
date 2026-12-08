import type { Piece } from '../../domain/pieces'
import type { Rng } from '../../domain/rng'

export const ROUNDS = 8
/** 다른 칸을 눌렀을 때 더해지는 시간 */
export const WRONG_MS = 1000
/** 한 문제에 쓸 수 있는 시간(넘기면 다음 문제로 넘어가고 1초가 더해진다) */
export const LIMIT_MS = 6000
/** 단계별 밝기 차이(%p). 뒤로 갈수록 줄어든다 */
export const DIFFS = [16, 14, 12, 10, 8, 7, 6, 5] as const
const SATURATION = 62
const BASE_LIGHT = 54

export interface OddRound {
  /** 한 변의 칸 수: 3 → 4 → 5 */
  size: number
  hue: number
  /** 나머지 칸의 밝기(%)와 다른 한 칸의 밝기(%) */
  light: number
  oddLight: number
  oddIndex: number
}

export interface OddRecord {
  piece: Piece
  ms: number
  wrong: number
}

export function sizeOf(round: number): number {
  return round < 3 ? 3 : round < 6 ? 4 : 5
}

export function makeRound(round: number, rng: Rng): OddRound {
  const size = sizeOf(round)
  const hue = Math.min(359, Math.floor(rng() * 360))
  const diff = DIFFS[Math.min(round, DIFFS.length - 1)]
  // 색상은 그대로 두고 밝기만 바꾼다(색약이어도 구분할 수 있게)
  const oddLight = BASE_LIGHT + (rng() < 0.5 ? diff : -diff)
  const cells = size * size
  const oddIndex = Math.min(cells - 1, Math.floor(rng() * cells))
  return { size, hue, light: BASE_LIGHT, oddLight, oddIndex }
}

export function makeRounds(rng: Rng): OddRound[] {
  return Array.from({ length: ROUNDS }, (_, k) => makeRound(k, rng))
}

export function colorOf(r: OddRound, index: number): string {
  return `hsl(${r.hue}, ${SATURATION}%, ${index === r.oddIndex ? r.oddLight : r.light}%)`
}

export function makeRecord(piece: Piece, ms: number, wrong: number): OddRecord {
  return { piece, ms: Math.round(ms / 10) * 10, wrong }
}

const sec = (ms: number) => (ms / 1000).toFixed(2)

export function recordText(r: OddRecord): string {
  return r.wrong > 0 ? `${sec(r.ms)}초 (틀림 ${r.wrong})` : `${sec(r.ms)}초`
}

export function whyText(r: OddRecord): string {
  return `${sec(r.ms)}초, 가장 오래 걸림`
}
