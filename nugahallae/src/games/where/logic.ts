import type { Piece } from '../../domain/pieces'
import type { Rng } from '../../domain/rng'

export const SIZE = 3
export const CELLS = SIZE * SIZE
export const ROUNDS = 4
export const MIN_MOVES = 5
export const MAX_MOVES = 7
/** 시작 자리의 점을 보여 주는 시간 */
export const DOT_MS = 1000
/** 화살표 하나의 간격과 보이는 시간(사이를 비워야 같은 방향이 이어져도 구분된다) */
export const STEP_MS = 700
export const ARROW_ON_MS = 520
/** 틀렸을 때 더해지는 시간 */
export const WRONG_MS = 3000
/** 한 문제에서 답을 고를 수 있는 시간(넘기면 틀린 것으로 본다) */
export const LIMIT_MS = 8000

export type Dir = 'up' | 'down' | 'left' | 'right'
export const DIRS: readonly Dir[] = ['up', 'right', 'down', 'left']
export const DIR_NAME: Record<Dir, string> = { up: '위', right: '오른쪽', down: '아래', left: '왼쪽' }

export interface Route {
  start: number
  moves: Dir[]
  end: number
}

export interface WhereRecord {
  piece: Piece
  ms: number
  wrong: number
}

/** 한 칸 옮긴 자리. 판 밖이면 null */
export function step(cell: number, dir: Dir): number | null {
  const row = Math.floor(cell / SIZE)
  const col = cell % SIZE
  if (dir === 'up') return row > 0 ? cell - SIZE : null
  if (dir === 'down') return row < SIZE - 1 ? cell + SIZE : null
  if (dir === 'left') return col > 0 ? cell - 1 : null
  return col < SIZE - 1 ? cell + 1 : null
}

const pick = (n: number, rng: Rng) => Math.min(n - 1, Math.floor(rng() * n))

export function makeRoute(rng: Rng): Route {
  const start = pick(CELLS, rng)
  const count = MIN_MOVES + pick(MAX_MOVES - MIN_MOVES + 1, rng)
  const moves: Dir[] = []
  let cell = start
  for (let k = 0; k < count; k++) {
    // 판 밖으로 나가는 방향은 후보에서 뺀다
    const ok = DIRS.filter((d) => step(cell, d) !== null)
    const dir = ok[pick(ok.length, rng)]
    moves.push(dir)
    cell = step(cell, dir) as number
  }
  return { start, moves, end: cell }
}

export function makeRoutes(rng: Rng): Route[] {
  return Array.from({ length: ROUNDS }, () => makeRoute(rng))
}

/** 화살표를 다 보여 주고 답을 받기 시작할 때까지 */
export function watchMs(route: Route): number {
  return DOT_MS + route.moves.length * STEP_MS
}

export function makeRecord(piece: Piece, ms: number, wrong: number): WhereRecord {
  return { piece, ms: Math.round(ms / 10) * 10, wrong }
}

const sec = (ms: number) => (ms / 1000).toFixed(2)

export function recordText(r: WhereRecord): string {
  return r.wrong > 0 ? `${sec(r.ms)}초 (틀림 ${r.wrong})` : `${sec(r.ms)}초`
}

export function whyText(r: WhereRecord): string {
  return `${sec(r.ms)}초로 가장 오래 걸림`
}
