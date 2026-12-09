import { test, expect } from 'vitest'
import {
  BUILTIN,
  MAX_MOVES,
  MIN_MOVES,
  SIZE,
  flipBoard,
  isFair,
  makeBoard,
  makeBoards,
  recordText,
  slideTo,
  solve,
  whyText,
} from '../logic'
import type { Board } from '../logic'
import { drawPieces } from '../../../domain/pieces'

function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

const at = (r: number, c: number) => r * SIZE + c

test('벽이나 가장자리 바로 앞까지 미끄러진다', () => {
  const b: Board = { walls: [at(2, 4)], start: at(2, 0), exit: at(5, 5) }
  expect(slideTo(b, at(2, 0), 'right')).toBe(at(2, 3))
  expect(slideTo(b, at(2, 0), 'left')).toBe(at(2, 0))
  expect(slideTo(b, at(2, 0), 'up')).toBe(at(0, 0))
  expect(slideTo(b, at(2, 0), 'down')).toBe(at(5, 0))
  expect(slideTo(b, at(0, 4), 'down')).toBe(at(1, 4))
  expect(slideTo(b, at(5, 4), 'up')).toBe(at(3, 4))
})

test('지나가기만 하는 출구는 도착이 아니다', () => {
  // 출구가 길 한가운데: 오른쪽으로 밀면 지나쳐서 끝까지 간다
  const b: Board = { walls: [], start: at(0, 0), exit: at(0, 3) }
  expect(slideTo(b, b.start, 'right')).toBe(at(0, 5))
  expect(solve(b)).toBeNull()
  // 벽이 받쳐 주면 한 수
  expect(solve({ ...b, walls: [at(0, 4)] })).toEqual(['right'])
})

test('풀이는 가장 적은 수이고, 따라가면 출구에 멈춘다', () => {
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const b = makeBoard(seeded(seed))
    const path = solve(b)!
    expect(path.length).toBeGreaterThanOrEqual(MIN_MOVES)
    expect(path.length).toBeLessThanOrEqual(MAX_MOVES)
    let pos = b.start
    for (const d of path) pos = slideTo(b, pos, d)
    expect(pos).toBe(b.exit)
    expect(b.walls).not.toContain(b.start)
    expect(b.walls).not.toContain(b.exit)
    expect(new Set(b.walls).size).toBe(b.walls.length)
    expect(b.walls.length).toBeGreaterThanOrEqual(5)
    expect(b.walls.length).toBeLessThanOrEqual(7)
  }
})

test('같은 rng면 같은 판, 조건에 맞는 판이 안 나오면 내장 판', () => {
  expect(makeBoard(seeded(4))).toEqual(makeBoard(seeded(4)))
  expect(isFair(BUILTIN)).toBe(true)
  expect(makeBoard(() => 0.5)).toBe(BUILTIN)
})

test('문구', () => {
  const [p] = drawPieces(2, () => 0.5)
  expect(recordText({ piece: p, ms: 12340, out: true })).toBe('12.34초')
  expect(recordText({ piece: p, ms: 45000, out: false })).toBe('시간 초과')
  expect(whyText({ piece: p, ms: 9870, out: true })).toBe('9.87초로 가장 느림')
  expect(whyText({ piece: p, ms: 45000, out: false })).toBe('시간 안에 못 나옴')
})

test('사람마다 다른 판을 만들되 최소 수는 모두 같다', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const list = makeBoards(seeded(seed), 6)
    const moves = solve(list[0])!.length
    expect(list).toHaveLength(6)
    for (const b of list) expect(solve(b)!.length).toBe(moves)
    expect(new Set(list.map((b) => JSON.stringify(b))).size).toBe(6)
  }
})

test('뒤집은 판은 풀이 수가 같고, 맞는 판을 못 찾으면 첫 판을 뒤집어 쓴다', () => {
  for (let k = 1; k <= 7; k++) {
    const f = flipBoard(BUILTIN, k)
    expect(f).not.toEqual(BUILTIN)
    expect(solve(f)!.length).toBe(solve(BUILTIN)!.length)
  }
  const list = makeBoards(() => 0.5, 3)
  expect(list[0]).toBe(BUILTIN)
  expect(list[1]).toEqual(flipBoard(BUILTIN, 1))
  expect(list[2]).toEqual(flipBoard(BUILTIN, 2))
})
