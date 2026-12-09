import type { Piece } from '../../domain/pieces'
import type { Rng } from '../../domain/rng'

export const SIZE = 3
export const CELLS = SIZE * SIZE
/** 문제 수(5명 이하). 인원이 많으면 roundsFor로 줄인다 */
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
/** 답을 누른 뒤 판정(정답·오답)을 따로 보여 주는 시간 */
export const JUDGE_MS = 700

/** 한 사람이 문제당 7초쯤 걸린다. 인원이 많아도 한 판이 2~3분 안에 끝나게 문제 수를 줄인다 */
export function roundsFor(players: number): number {
  if (players >= 9) return 2
  if (players >= 6) return 3
  return ROUNDS
}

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

/** 문제별 화살표 수. 판마다 한 번 정해 모든 사람이 같은 구성으로 푼다 */
export function makeCounts(rng: Rng, rounds: number = ROUNDS): number[] {
  return Array.from({ length: rounds }, () => MIN_MOVES + pick(MAX_MOVES - MIN_MOVES + 1, rng))
}

/** count를 주면 그 수만큼, 없으면 5~7개 중에서 고른다 */
export function makeRoute(rng: Rng, fixed?: number): Route {
  const start = pick(CELLS, rng)
  const count = fixed ?? MIN_MOVES + pick(MAX_MOVES - MIN_MOVES + 1, rng)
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

/** 한 사람 몫의 문제. counts(문제별 화살표 수)를 주면 그 구성 그대로 새 문제를 만든다 */
export function makeRoutes(rng: Rng, counts?: number[]): Route[] {
  if (counts) return counts.map((count) => makeRoute(rng, count))
  return Array.from({ length: ROUNDS }, () => makeRoute(rng))
}

/** 사람마다 새 문제(앞사람 답을 봐도 쓸 수 없다). 문제 수와 화살표 수 구성은 모두 같다 */
export function makeAllRoutes(rng: Rng, players: number): Route[][] {
  const counts = makeCounts(rng, roundsFor(players))
  return Array.from({ length: players }, () => makeRoutes(rng, counts))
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
  return `${sec(r.ms)}초로 가장 느림`
}
