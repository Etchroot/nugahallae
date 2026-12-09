import type { Piece } from '../../domain/pieces'
import type { Rng } from '../../domain/rng'

export const SIZE = 4
export const CELLS = SIZE * SIZE
export const DIFFS = 3
export const PENALTY_MS = 1000
/** 한 사람의 상한 시간 */
export const MAX_MS = 40000

/** 비슷하지만 뚜렷이 구분되는 그림 짝. 한 판에서 짝 하나는 한 칸에만 쓴다 */
export const PAIRS: readonly (readonly [string, string])[] = [
  ['🍎', '🍅'],
  ['🍊', '🍑'],
  ['🍋', '🍌'],
  ['🐶', '🐺'],
  ['🐱', '🐯'],
  ['🐭', '🐹'],
  ['🐻', '🐨'],
  ['🐸', '🐢'],
  ['🌞', '🌻'],
  ['⚽', '🏀'],
  ['🚗', '🚕'],
  ['🚌', '🚎'],
  ['🍩', '🍪'],
  ['🍔', '🥪'],
  ['🌲', '🌳'],
  ['🌷', '🌹'],
  ['📕', '📗'],
  ['💙', '💚'],
  ['🍦', '🍧'],
  ['🎁', '🎀'],
  ['🐮', '🐷'],
  ['👟', '👞'],
  ['🎩', '👒'],
  ['🍙', '🍚'],
  ['🥕', '🌽'],
  ['🍉', '🍈'],
  ['⏰', '🕰️'],
  ['🔔', '🛎️'],
]

export interface Board {
  /** 위 판 16칸 */
  top: string[]
  /** 아래 판 16칸: diffs의 칸만 위 판과 다르다 */
  bottom: string[]
  /** 다른 칸 번호(작은 순) */
  diffs: number[]
}

export interface SpotRecord {
  piece: Piece
  /** 걸린 시간(벌점 포함, 10ms 단위) */
  ms: number
}

export function shuffled<T>(list: readonly T[], rng: Rng): T[] {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.max(0, Math.floor(rng() * (i + 1))))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** 한 사람이 볼 판 */
export function makeBoard(rng: Rng): Board {
  const pairs = shuffled(PAIRS, rng).slice(0, CELLS)
  const side = pairs.map(() => (rng() < 0.5 ? 0 : 1))
  const diffs = shuffled(
    pairs.map((_, i) => i),
    rng,
  )
    .slice(0, DIFFS)
    .sort((a, b) => a - b)
  const top = pairs.map((p, i) => p[side[i]])
  const bottom = pairs.map((p, i) => (diffs.includes(i) ? p[1 - side[i]] : p[side[i]]))
  return { top, bottom, diffs }
}

/** 사람마다 다른 판(그림도 다른 칸도 새로). 앞사람이 누른 자리를 따라 할 수 없게 한다 */
export function makeBoards(rng: Rng, people: number): Board[] {
  return Array.from({ length: people }, () => makeBoard(rng))
}

export function makeRecord(piece: Piece, ms: number): SpotRecord {
  return { piece, ms: Math.round(Math.min(MAX_MS, Math.max(0, ms)) / 10) * 10 }
}

export const sec = (ms: number) => (ms / 1000).toFixed(2)

export function recordText(r: SpotRecord): string {
  return `${sec(r.ms)}초`
}

export function whyText(r: SpotRecord): string {
  return `${sec(r.ms)}초로 가장 느림`
}
