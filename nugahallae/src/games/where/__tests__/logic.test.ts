import { test, expect } from 'vitest'
import {
  CELLS,
  DOT_MS,
  MAX_MOVES,
  MIN_MOVES,
  ROUNDS,
  STEP_MS,
  makeAllRoutes,
  makeRecord,
  makeRoutes,
  roundsFor,
  recordText,
  step,
  watchMs,
  whyText,
} from '../logic'
import { drawPieces } from '../../../domain/pieces'

const seeded = (s: number) => () => {
  s = (s * 1664525 + 1013904223) % 4294967296
  return s / 4294967296
}
const piece = drawPieces(2, () => 0.5)[0]

test('한 칸 옮기기: 판 밖이면 null', () => {
  expect(step(4, 'up')).toBe(1)
  expect(step(4, 'down')).toBe(7)
  expect(step(4, 'left')).toBe(3)
  expect(step(4, 'right')).toBe(5)
  expect(step(0, 'up')).toBeNull()
  expect(step(0, 'left')).toBeNull()
  expect(step(8, 'down')).toBeNull()
  expect(step(8, 'right')).toBeNull()
  expect(step(2, 'right')).toBeNull()
  expect(step(3, 'left')).toBeNull()
})

test('문제 4개: 화살표 5~7개, 판 밖으로 나가지 않고 끝 자리가 맞다', () => {
  for (let seed = 1; seed <= 50; seed++) {
    const routes = makeRoutes(seeded(seed))
    expect(routes).toHaveLength(ROUNDS)
    for (const r of routes) {
      expect(r.start).toBeGreaterThanOrEqual(0)
      expect(r.start).toBeLessThan(CELLS)
      expect(r.moves.length).toBeGreaterThanOrEqual(MIN_MOVES)
      expect(r.moves.length).toBeLessThanOrEqual(MAX_MOVES)
      let cell: number | null = r.start
      for (const d of r.moves) {
        cell = step(cell as number, d)
        expect(cell).not.toBeNull()
      }
      expect(cell).toBe(r.end)
    }
  }
})

test('같은 rng면 같은 문제, 극단값에서도 깨지지 않는다', () => {
  expect(makeRoutes(seeded(9))).toEqual(makeRoutes(seeded(9)))
  expect(makeRoutes(() => 0)[0].moves).toHaveLength(MIN_MOVES)
  expect(makeRoutes(() => 1)[0].moves).toHaveLength(MAX_MOVES)
})

test('사람마다 새 문제, 문제 수와 화살표 수 구성은 모두 같다', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const all = makeAllRoutes(seeded(seed), 4)
    expect(all).toHaveLength(4)
    const shape = all[0].map((r) => r.moves.length)
    for (const routes of all) expect(routes.map((r) => r.moves.length)).toEqual(shape)
    expect(new Set(all.map((routes) => JSON.stringify(routes))).size).toBeGreaterThan(1)
  }
})

test('인원이 많으면 문제 수를 줄인다', () => {
  expect(roundsFor(2)).toBe(4)
  expect(roundsFor(5)).toBe(4)
  expect(roundsFor(6)).toBe(3)
  expect(roundsFor(8)).toBe(3)
  expect(roundsFor(9)).toBe(2)
  expect(roundsFor(10)).toBe(2)
  expect(makeAllRoutes(seeded(3), 10)[0]).toHaveLength(2)
})

test('보는 시간과 문구', () => {
  const r = makeRoutes(seeded(2))[0]
  expect(watchMs(r)).toBe(DOT_MS + r.moves.length * STEP_MS)
  expect(recordText(makeRecord(piece, 4321, 0))).toBe('4.32초')
  expect(recordText(makeRecord(piece, 9000, 1))).toBe('9.00초 (틀림 1)')
  expect(whyText(makeRecord(piece, 9000, 1))).toBe('9.00초로 가장 느림')
})
