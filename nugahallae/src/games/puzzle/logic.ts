import type { Piece } from '../../domain/pieces'
import type { Rng } from '../../domain/rng'

export const SIDE = 3
/** 칸마다 놓인 숫자. 0은 빈칸 */
export type Tiles = readonly number[]
export const SOLVED: Tiles = [1, 2, 3, 4, 5, 6, 7, 8, 0]
export const SHUFFLE_MOVES = 10
export const MAX_MS = 60000

export interface PuzzleRecord {
  piece: Piece
  ms: number
  /** 끝났을 때 제자리가 아닌 숫자 칸 수(다 맞추면 0) */
  left: number
}

/** 상하좌우로 붙어 있는 칸들 */
export function neighbors(i: number): number[] {
  const r = Math.floor(i / SIDE)
  const c = i % SIDE
  const out: number[] = []
  if (r > 0) out.push(i - SIDE)
  if (r < SIDE - 1) out.push(i + SIDE)
  if (c > 0) out.push(i - 1)
  if (c < SIDE - 1) out.push(i + 1)
  return out
}

export function isSolved(tiles: Tiles): boolean {
  return tiles.every((v, i) => v === SOLVED[i])
}

export function misplaced(tiles: Tiles): number {
  return tiles.filter((v, i) => v !== 0 && v !== SOLVED[i]).length
}

function swapped(tiles: Tiles, a: number, b: number): number[] {
  const next = [...tiles]
  ;[next[a], next[b]] = [next[b], next[a]]
  return next
}

/**
 * 완성 상태에서 빈칸을 무작위로 움직여 섞는다(그래서 반드시 풀린다).
 * 직전 수를 되돌리지 않고, 섞은 결과가 완성 상태면 더 움직인다.
 */
export function shuffle(rng: Rng, moves = SHUFFLE_MOVES): number[] {
  let tiles: number[] = [...SOLVED]
  let blank = tiles.indexOf(0)
  let prev = -1
  let done = 0
  while (done < moves || isSolved(tiles)) {
    const options = neighbors(blank).filter((n) => n !== prev)
    const to = options[Math.min(options.length - 1, Math.floor(rng() * options.length))]
    tiles = swapped(tiles, blank, to)
    prev = blank
    blank = to
    done++
  }
  return tiles
}

/** i번 칸을 눌렀을 때: 빈칸 옆이면 빈칸으로 옮기고, 아니면 그대로 돌려준다 */
export function tapTile(tiles: Tiles, i: number): Tiles {
  const blank = tiles.indexOf(0)
  if (!neighbors(blank).includes(i)) return tiles
  return swapped(tiles, blank, i)
}

/** 초 단위 점수. 시간을 넘기면 60초 + 제자리가 아닌 칸 수 */
export function scoreOf(r: PuzzleRecord): number {
  return r.left === 0 ? r.ms / 1000 : MAX_MS / 1000 + r.left
}

export function recordText(r: PuzzleRecord): string {
  return r.left === 0 ? `${(r.ms / 1000).toFixed(2)}초` : `시간 초과 · ${r.left}칸 남음`
}

export function whyText(r: PuzzleRecord): string {
  return r.left === 0 ? `${(r.ms / 1000).toFixed(2)}초, 가장 오래 걸림` : `시간 초과(${r.left}칸 남음)`
}
