import type { Piece } from '../../domain/pieces'
import type { Rng } from '../../domain/rng'

export const STICKS = 4
export const THROWS = 3

export interface YutThrow {
  /** 윷가락마다 true면 배(뒤집힌 평평한 면)가 위 */
  sticks: boolean[]
  name: string
  score: number
}

export interface YutRecord {
  piece: Piece
  total: number
  names: string[]
}

/** 뒤집힌(배) 개수 → 이름·점수. 0개는 모 */
const TABLE: readonly { name: string; score: number }[] = [
  { name: '모', score: 5 },
  { name: '도', score: 1 },
  { name: '개', score: 2 },
  { name: '걸', score: 3 },
  { name: '윷', score: 4 },
]

export function resultOf(sticks: boolean[]): { name: string; score: number } {
  return TABLE[sticks.filter(Boolean).length]
}

/** 윷가락 4개가 각각 50%로 뒤집힌다 */
export function throwYut(rng: Rng): YutThrow {
  const sticks = Array.from({ length: STICKS }, () => rng() < 0.5)
  return { sticks, ...resultOf(sticks) }
}

export function makeRecord(piece: Piece, throws: YutThrow[]): YutRecord {
  return {
    piece,
    total: throws.reduce((sum, t) => sum + t.score, 0),
    names: throws.map((t) => t.name),
  }
}

export function recordText(r: YutRecord): string {
  return `${r.names.join('·')} ${r.total}점`
}

export function whyText(r: YutRecord): string {
  return `합 ${r.total}점으로 가장 낮음`
}
