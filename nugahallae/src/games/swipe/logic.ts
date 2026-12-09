import type { Piece } from '../../domain/pieces'
import type { Rng } from '../../domain/rng'

export type Dir = 'up' | 'right' | 'down' | 'left'

export const DIRS: readonly Dir[] = ['up', 'right', 'down', 'left']
export const QUESTIONS = 12
/** 빨간(반대로) 문제 수: 전체의 1/3 */
export const RED_COUNT = 4
/** 이만큼 움직여야 밀기로 본다 */
export const MIN_SWIPE_PX = 30
export const PENALTY_MS = 1000
/** 한 사람의 상한 */
export const MAX_MS = 30000

export interface Question {
  dir: Dir
  /** 빨간 화살표: 반대로 밀어야 한다 */
  red: boolean
}

export interface SwipeRecord {
  piece: Piece
  /** 걸린 시간 + 벌점(ms) */
  ms: number
  wrong: number
  /** 상한 시간 안에 못 끝냈다 */
  timeout: boolean
}

const OPPOSITE: Record<Dir, Dir> = { up: 'down', down: 'up', left: 'right', right: 'left' }

export function opposite(d: Dir): Dir {
  return OPPOSITE[d]
}

/** 12문제. 빨간 문제는 정확히 4개, 같은 화살표가 연달아 나오지 않는다 */
export function makeQuestions(rng: Rng): Question[] {
  const red = Array.from({ length: QUESTIONS }, (_, i) => i < RED_COUNT)
  for (let i = red.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rng() * (i + 1)))
    ;[red[i], red[j]] = [red[j], red[i]]
  }
  const out: Question[] = []
  for (let i = 0; i < QUESTIONS; i++) {
    let k = Math.min(DIRS.length - 1, Math.floor(rng() * DIRS.length))
    const prev = out[i - 1]
    if (prev && prev.dir === DIRS[k] && prev.red === red[i]) k = (k + 1) % DIRS.length
    out.push({ dir: DIRS[k], red: red[i] })
  }
  return out
}

/** 사람마다 다른 12문제. 빨강 4개 규칙이 같아 난이도는 같고, 앞사람 순서를 외워 둘 수 없다 */
export function makeQuestionSets(rng: Rng, people: number): Question[][] {
  return Array.from({ length: people }, () => makeQuestions(rng))
}

/** 그 문제에서 밀어야 하는 방향 */
export function expectedDir(q: Question): Dir {
  return q.red ? opposite(q.dir) : q.dir
}

/** 손가락 이동량 → 방향. 30px 미만이면 null. 더 크게 움직인 축으로 판정한다 */
export function swipeDir(dx: number, dy: number): Dir | null {
  const ax = Math.abs(dx)
  const ay = Math.abs(dy)
  if (Math.max(ax, ay) < MIN_SWIPE_PX) return null
  if (ax >= ay) return dx > 0 ? 'right' : 'left'
  return dy > 0 ? 'down' : 'up'
}

export function keyDir(key: string): Dir | null {
  if (key === 'ArrowUp') return 'up'
  if (key === 'ArrowDown') return 'down'
  if (key === 'ArrowLeft') return 'left'
  if (key === 'ArrowRight') return 'right'
  return null
}

export function makeRecord(piece: Piece, elapsedMs: number, wrong: number): SwipeRecord {
  return { piece, ms: Math.round(elapsedMs) + wrong * PENALTY_MS, wrong, timeout: false }
}

/** 상한 시간까지 못 끝낸 기록: 남은 문제마다 1초씩 더한다 */
export function makeTimeoutRecord(piece: Piece, wrong: number, unanswered: number): SwipeRecord {
  return { piece, ms: MAX_MS + (wrong + unanswered) * PENALTY_MS, wrong, timeout: true }
}

const seconds = (ms: number) => (ms / 1000).toFixed(2)

export function recordText(r: SwipeRecord): string {
  if (r.timeout) return `${seconds(r.ms)}초 (시간 초과)`
  return r.wrong > 0 ? `${seconds(r.ms)}초 (실수 ${r.wrong}번)` : `${seconds(r.ms)}초`
}

export function whyText(r: SwipeRecord): string {
  return `${seconds(r.ms)}초로 가장 느림`
}
