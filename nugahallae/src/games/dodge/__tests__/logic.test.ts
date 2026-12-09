import { test, expect } from 'vitest'
import {
  FIELD_H,
  FIELD_W,
  MAX_MS,
  PLAYER_R,
  PLAYER_Y,
  ROCK_R,
  anyHit,
  clampPlayerX,
  collides,
  makeRecord,
  makeRocks,
  rerollX,
  recordText,
  rockY,
  visibleRocks,
  whyText,
} from '../logic'
import { drawPieces } from '../../../domain/pieces'

function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}
const [piece] = drawPieces(2, () => 0.5)

test('같은 rng면 같은 돌 일정, 모두 무대 안에서 30초 전에 시작한다', () => {
  const a = makeRocks(seeded(3))
  expect(makeRocks(seeded(3))).toEqual(a)
  expect(a.length).toBeGreaterThan(40)
  expect(a.length).toBeLessThan(120)
  for (const r of a) {
    expect(r.at).toBeLessThan(MAX_MS)
    expect(r.x).toBeGreaterThanOrEqual(ROCK_R)
    expect(r.x).toBeLessThanOrEqual(FIELD_W - ROCK_R)
    expect(r.speed).toBeGreaterThan(0)
  }
})

test('가로 위치만 새로 뽑고 시각·속도는 그대로 둔다', () => {
  const a = makeRocks(seeded(3))
  const b = rerollX(a, seeded(99))
  expect(b.map((r) => [r.at, r.speed])).toEqual(a.map((r) => [r.at, r.speed]))
  expect(b.map((r) => r.x)).not.toEqual(a.map((r) => r.x))
  for (const r of b) {
    expect(r.x).toBeGreaterThanOrEqual(ROCK_R)
    expect(r.x).toBeLessThanOrEqual(FIELD_W - ROCK_R)
  }
})

test('뒤로 갈수록 촘촘하고 빨라진다', () => {
  const a = makeRocks(seeded(11))
  const avg = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length
  const early = a.filter((r) => r.at < 8000)
  const late = a.filter((r) => r.at >= 22000)
  expect(late.length).toBeGreaterThan(early.length)
  expect(avg(late.map((r) => r.speed))).toBeGreaterThan(avg(early.map((r) => r.speed)))
})

test('돌 위치는 시간에 비례한다', () => {
  const rock = { at: 1000, x: 100, speed: 0.2 }
  expect(rockY(rock, 999)).toBeNull()
  expect(rockY(rock, 1000)).toBe(-ROCK_R)
  expect(rockY(rock, 2000)).toBeCloseTo(-ROCK_R + 200, 10)
})

test('충돌 판정: 같은 높이에서 가까우면 맞고, 멀거나 아직 위에 있으면 안 맞는다', () => {
  const rock = { at: 0, x: 100, speed: 0.2 }
  const atPlayer = (PLAYER_Y + ROCK_R) / 0.2 // 돌 중심이 내 높이에 오는 시각
  expect(collides(rock, atPlayer, 100)).toBe(true)
  expect(collides(rock, atPlayer, 100 + ROCK_R + PLAYER_R + 1)).toBe(false)
  expect(collides(rock, atPlayer, 100 + 20)).toBe(true)
  expect(collides(rock, atPlayer - 600, 100)).toBe(false)
  expect(collides({ ...rock, at: atPlayer + 1 }, atPlayer, 100)).toBe(false)
  expect(anyHit([rock, { at: 0, x: 250, speed: 0.2 }], atPlayer, 250)).toBe(true)
  expect(anyHit([rock], atPlayer, 250)).toBe(false)
})

test('내 동물은 무대 밖으로 나가지 않는다', () => {
  expect(clampPlayerX(-50)).toBe(PLAYER_R)
  expect(clampPlayerX(9999)).toBe(FIELD_W - PLAYER_R)
  expect(clampPlayerX(120)).toBe(120)
})

test('바닥을 지난 돌은 그리지 않는다', () => {
  const rock = { at: 0, x: 100, speed: 0.2 }
  expect(visibleRocks([rock], 500)).toHaveLength(1)
  expect(visibleRocks([rock], (FIELD_H + 2 * ROCK_R) / 0.2 + 1)).toHaveLength(0)
})

test('기록 문구와 상한', () => {
  expect(makeRecord(piece, 4321.4).ms).toBe(4321)
  expect(makeRecord(piece, 99999).ms).toBe(MAX_MS)
  expect(recordText(makeRecord(piece, 4321))).toBe('4.32초')
  expect(recordText(makeRecord(piece, MAX_MS))).toBe('30.00초 (끝까지 버팀)')
  expect(whyText(makeRecord(piece, 4321))).toBe('4.32초로 가장 짧게 버팀')
})
