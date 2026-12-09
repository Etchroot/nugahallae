import type { Piece } from '../../domain/pieces'
import type { Rng } from '../../domain/rng'

export const SIDE = 3
/** 칸마다 놓인 숫자. 0은 빈칸 */
export type Tiles = readonly number[]
export const SOLVED: Tiles = [1, 2, 3, 4, 5, 6, 7, 8, 0]
/** 모든 판의 가장 짧은 풀이 수. 예전 무작위 10수 섞기(2~10수)의 어려운 쪽에 맞췄다 */
export const OPTIMAL_MOVES = 8
/** 한 사람 제한 시간. 8수짜리 판이라 30초면 넉넉하고, 못 푸는 사람을 오래 기다리지 않는다 */
export const MAX_MS = 30000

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

/** 완성 상태에서 정확히 depth수 떨어진(가장 짧은 풀이가 depth수인) 판 전부. 너비 우선 탐색 */
export function boardsAt(depth: number): number[][] {
  const seen = new Set<string>([SOLVED.join('')])
  let frontier: number[][] = [[...SOLVED]]
  for (let d = 0; d < depth; d++) {
    const nextFrontier: number[][] = []
    for (const tiles of frontier) {
      const blank = tiles.indexOf(0)
      for (const i of neighbors(blank)) {
        const moved = swapped(tiles, blank, i)
        const key = moved.join('')
        if (seen.has(key)) continue
        seen.add(key)
        nextFrontier.push(moved)
      }
    }
    frontier = nextFrontier
  }
  return frontier
}

/**
 * 사람마다 다른 판을 주되 가장 짧은 풀이 수는 모두 같게 한다(앞사람이 푼 순서를 따라 할 수 없고, 난이도는 같다).
 * 8수짜리 판은 116가지라 10명에게 겹치지 않게 줄 수 있다.
 */
export function makeBoards(players: number, rng: Rng, depth = OPTIMAL_MOVES): number[][] {
  const pool = boardsAt(depth)
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.max(0, Math.floor(rng() * (i + 1))))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  return Array.from({ length: players }, (_, k) => pool[k % pool.length])
}

/** i번 칸을 눌렀을 때: 빈칸 옆이면 빈칸으로 옮기고, 아니면 그대로 돌려준다 */
export function tapTile(tiles: Tiles, i: number): Tiles {
  const blank = tiles.indexOf(0)
  if (!neighbors(blank).includes(i)) return tiles
  return swapped(tiles, blank, i)
}

/** 초 단위 점수. 시간을 넘기면 제한 시간 + 제자리가 아닌 칸 수 */
export function scoreOf(r: PuzzleRecord): number {
  return r.left === 0 ? r.ms / 1000 : MAX_MS / 1000 + r.left
}

export function recordText(r: PuzzleRecord): string {
  return r.left === 0 ? `${(r.ms / 1000).toFixed(2)}초` : `시간 초과 · ${r.left}칸 남음`
}

export function whyText(r: PuzzleRecord): string {
  return r.left === 0 ? `${(r.ms / 1000).toFixed(2)}초, 가장 오래 걸림` : `시간 초과, ${r.left}칸 남음`
}
