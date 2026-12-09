import type { Piece } from '../../domain/pieces'
import type { Rng } from '../../domain/rng'

/** 한 변의 칸 수 */
export const SIZE = 6
export const MAX_MS = 45000
export const MIN_MOVES = 3
export const MAX_MOVES = 6

export type Dir = 'up' | 'down' | 'left' | 'right'
export const DIRS: readonly Dir[] = ['up', 'down', 'left', 'right']

const STEP: Record<Dir, readonly [number, number]> = {
  up: [-1, 0],
  down: [1, 0],
  left: [0, -1],
  right: [0, 1],
}

/** 칸 번호 = 줄 * SIZE + 열 */
export interface Board {
  walls: number[]
  start: number
  exit: number
}

export interface SlideRecord {
  piece: Piece
  /** 걸린 시간. 시간 초과면 MAX_MS */
  ms: number
  out: boolean
}

/** 한 방향으로 밀었을 때 멈추는 칸: 벽이나 가장자리 바로 앞까지 미끄러진다 */
export function slideTo(board: Board, pos: number, dir: Dir): number {
  const [dr, dc] = STEP[dir]
  let r = Math.floor(pos / SIZE)
  let c = pos % SIZE
  for (;;) {
    const nr = r + dr
    const nc = c + dc
    if (nr < 0 || nr >= SIZE || nc < 0 || nc >= SIZE) break
    if (board.walls.includes(nr * SIZE + nc)) break
    r = nr
    c = nc
  }
  return r * SIZE + c
}

/** 가장 적은 수로 출구에 "멈추는" 방법(너비 우선 탐색). 못 풀면 null */
export function solve(board: Board): Dir[] | null {
  if (board.start === board.exit) return []
  const from = new Map<number, { prev: number; dir: Dir }>()
  const seen = new Set<number>([board.start])
  let frontier = [board.start]
  while (frontier.length > 0) {
    const nextFrontier: number[] = []
    for (const pos of frontier) {
      for (const dir of DIRS) {
        const to = slideTo(board, pos, dir)
        if (seen.has(to)) continue
        seen.add(to)
        from.set(to, { prev: pos, dir })
        if (to === board.exit) {
          const path: Dir[] = []
          let cur = to
          while (cur !== board.start) {
            const step = from.get(cur)!
            path.unshift(step.dir)
            cur = step.prev
          }
          return path
        }
        nextFrontier.push(to)
      }
    }
    frontier = nextFrontier
  }
  return null
}

export function isFair(board: Board): boolean {
  const path = solve(board)
  return path !== null && path.length >= MIN_MOVES && path.length <= MAX_MOVES
}

/** 무작위 판이 조건에 맞지 않을 때 쓰는 내장 판(5수: 위, 왼쪽, 아래, 오른쪽, 위) */
export const BUILTIN: Board = {
  walls: [0, 11, 13, 21, 24],
  start: 26,
  exit: 4,
}

function randomBoard(rng: Rng): Board {
  const taken = new Set<number>()
  const take = () => {
    let c = Math.min(SIZE * SIZE - 1, Math.floor(rng() * SIZE * SIZE))
    while (taken.has(c)) c = (c + 1) % (SIZE * SIZE)
    taken.add(c)
    return c
  }
  const wallCount = 5 + Math.min(2, Math.floor(rng() * 3))
  const walls = Array.from({ length: wallCount }, take)
  const start = take()
  const exit = take()
  return { walls, start, exit }
}

/**
 * 판 하나: 3~6수에 풀리는 것만 채택한다.
 * moves를 주면 최소 수가 정확히 그 수인 판만 채택하고, 끝내 못 찾으면 null.
 */
export function makeBoard(rng: Rng): Board
export function makeBoard(rng: Rng, moves: number): Board | null
export function makeBoard(rng: Rng, moves?: number): Board | null {
  // 최소 수를 맞춰야 할 때는 맞는 판이 드물어 더 많이 뽑아 본다(판 하나 검사는 36칸 탐색이라 가볍다)
  const tries = moves === undefined ? 200 : 1500
  for (let i = 0; i < tries; i++) {
    const b = randomBoard(rng)
    if (!isFair(b)) continue
    if (moves === undefined || solve(b)!.length === moves) return b
  }
  return moves === undefined ? BUILTIN : null
}

const flipCell = (i: number, k: number) => {
  const r = Math.floor(i / SIZE)
  const c = i % SIZE
  const m = SIZE - 1
  // k의 비트: 1 좌우 뒤집기, 2 상하 뒤집기, 4 대각선 뒤집기
  const [r1, c1] = k & 4 ? [c, r] : [r, c]
  return (k & 2 ? m - r1 : r1) * SIZE + (k & 1 ? m - c1 : c1)
}

/** 판을 뒤집거나 돌린 판(k=1~7). 풀이 수는 그대로다 */
export function flipBoard(b: Board, k: number): Board {
  return { walls: b.walls.map((w) => flipCell(w, k)), start: flipCell(b.start, k), exit: flipCell(b.exit, k) }
}

/**
 * 사람마다 다른 판. 앞사람의 길을 따라 할 수 없게 하되,
 * 최소 수는 첫 판과 같게 맞춰 난이도를 같게 한다. 같은 수의 판을 못 찾으면 첫 판을 뒤집어 쓴다.
 */
export function makeBoards(rng: Rng, people: number): Board[] {
  const first = makeBoard(rng)
  const moves = solve(first)!.length
  const out = [first]
  for (let i = 1; i < people; i++) {
    out.push(makeBoard(rng, moves) ?? flipBoard(first, ((i - 1) % 7) + 1))
  }
  return out
}

const sec = (ms: number) => (ms / 1000).toFixed(2)

export function recordText(r: SlideRecord): string {
  return r.out ? `${sec(r.ms)}초` : '시간 초과'
}

export function whyText(r: SlideRecord): string {
  return r.out ? `${sec(r.ms)}초로 가장 느림` : '시간 안에 못 나옴'
}
