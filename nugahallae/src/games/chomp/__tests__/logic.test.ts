import { test, expect } from 'vitest'
import { CELLS, COLS, HOT, ROWS, eat, initChomp, reach, remaining } from '../logic'

const at = (r: number, c: number) => r * COLS + c

test('판은 가로 5 × 세로 4, 왼쪽 위가 매운 조각', () => {
  expect(COLS).toBe(5)
  expect(ROWS).toBe(4)
  expect(HOT).toBe(at(0, 0))
  const s = initChomp()
  expect(s.alive).toHaveLength(CELLS)
  expect(remaining(s)).toBe(20)
  expect(s.turn).toBe(0)
  expect(s.loser).toBeNull()
})

test('고른 칸과 그 오른쪽·아래쪽 칸이 모두 사라진다', () => {
  expect(reach(at(2, 3))).toEqual([at(2, 3), at(2, 4), at(3, 3), at(3, 4)])
  expect(reach(at(3, 4))).toEqual([at(3, 4)])
  expect(reach(at(0, 0))).toHaveLength(20)
  const s = eat(initChomp(), at(1, 2), 3)
  expect(remaining(s)).toBe(20 - 9)
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) expect(s.alive[at(r, c)]).toBe(!(r >= 1 && c >= 2))
  expect(s.turn).toBe(1)
  expect(s.loser).toBeNull()
})

test('차례는 돌아가고, 이미 없는 칸·판 밖은 고를 수 없다', () => {
  let s = initChomp()
  s = eat(s, at(3, 4), 2)
  expect(s.turn).toBe(1)
  expect(eat(s, at(3, 4), 2)).toBe(s)
  expect(eat(s, -1, 2)).toBe(s)
  expect(eat(s, CELLS, 2)).toBe(s)
  expect(eat(s, 1.5, 2)).toBe(s)
  s = eat(s, at(3, 3), 2)
  expect(s.turn).toBe(0)
})

test('매운 조각은 언제든 고를 수 있고, 고르면 그 사람이 벌칙(다른 조각은 남는다)', () => {
  const first = eat(initChomp(), HOT, 3)
  expect(first.loser).toBe(0)
  expect(first.alive[HOT]).toBe(false)
  expect(remaining(first)).toBe(19)
  let s = eat(initChomp(), at(3, 4), 3)
  s = eat(s, HOT, 3)
  expect(s.loser).toBe(1)
  // 끝난 뒤에는 더 고를 수 없다
  expect(eat(s, at(0, 1), 3)).toBe(s)
})

test('다른 칸을 다 먹으면 매운 조각만 남고, 다음 사람이 먹을 수밖에 없다', () => {
  let s = initChomp()
  s = eat(s, at(0, 1), 2) // 첫 줄의 오른쪽 전부와 그 아래
  s = eat(s, at(1, 0), 2) // 남은 왼쪽 세로줄
  expect(remaining(s)).toBe(1)
  expect(s.alive[HOT]).toBe(true)
  expect(s.turn).toBe(0)
  s = eat(s, HOT, 2)
  expect(s.loser).toBe(0)
  expect(remaining(s)).toBe(0)
})
