import { test, expect } from 'vitest'
import { CELLS, MINES, currentTurn, initMine, makeField, neighborCount, openCell } from '../logic'

const lcg = (seed: number) => {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return s / 2147483647
  }
}

const fieldOf = (...mines: number[]) => Array.from({ length: CELLS }, (_, i) => mines.includes(i))

test('지뢰는 언제나 서로 다른 3칸', () => {
  for (const rng of [() => 0, () => 0.5, () => 0.999999, lcg(3), lcg(99)]) {
    const field = makeField(rng)
    expect(field).toHaveLength(CELLS)
    expect(field.filter(Boolean)).toHaveLength(MINES)
  }
})

test('rng에 따라 지뢰 자리가 달라진다', () => {
  expect(makeField(() => 0)).not.toEqual(makeField(() => 0.999999))
})

test('주변 8칸의 지뢰 수를 센다(가장자리 밖은 세지 않는다)', () => {
  const field = fieldOf(0, 1, 6)
  expect(neighborCount(field, 5)).toBe(3)
  expect(neighborCount(field, 2)).toBe(2)
  expect(neighborCount(field, 12)).toBe(1)
  expect(neighborCount(field, 24)).toBe(0)
  // 4번(첫 줄 오른쪽 끝)과 5번(둘째 줄 왼쪽 끝)은 이웃이 아니다
  expect(neighborCount(fieldOf(5), 4)).toBe(0)
  expect(neighborCount(fieldOf(4), 5)).toBe(0)
})

test('안전한 칸을 열면 차례가 넘어가고, 같은 칸은 다시 열리지 않는다', () => {
  const s0 = { ...initMine(() => 0), field: fieldOf(0, 1, 2) }
  const s1 = openCell(s0, 10)
  expect(s1.open[10]).toBe(true)
  expect(currentTurn(s1, 3)).toBe(1)
  expect(openCell(s1, 10)).toBe(s1)
  expect(openCell(s1, 99)).toBe(s1)
})

test('지뢰를 열면 끝나고 그 뒤 입력은 무시된다', () => {
  const s0 = { ...initMine(() => 0), field: fieldOf(0, 1, 2) }
  const s1 = openCell(openCell(s0, 10), 1)
  expect(s1.hit).toBe(1)
  expect(currentTurn(s1, 3)).toBe(1)
  expect(openCell(s1, 11)).toBe(s1)
})

test('안전한 22칸을 다 열면 남는 칸은 지뢰뿐이라 반드시 끝난다', () => {
  let s = initMine(lcg(5))
  for (let i = 0; i < CELLS; i++) if (!s.field[i]) s = openCell(s, i)
  expect(s.moves).toBe(CELLS - MINES)
  expect(s.hit).toBeNull()
  const rest = s.open.map((o, i) => (o ? -1 : i)).filter((i) => i >= 0)
  expect(rest.every((i) => s.field[i])).toBe(true)
  expect(openCell(s, rest[0]).hit).toBe(rest[0])
})
