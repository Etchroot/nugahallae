import { test, expect } from 'vitest'
import {
  FIELD_W,
  JUMP_HEIGHT,
  JUMP_MS,
  OBSTACLES,
  OBSTACLE_H,
  PLAYER_X,
  anyHit,
  clearedCount,
  distanceAt,
  hits,
  jumpHeight,
  makeArrivals,
  obstacleX,
  recordText,
  visibleObstacles,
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

test('장애물 30개, 같은 rng면 같은 간격, 간격은 뛰고 내려올 만큼 넉넉하다', () => {
  for (const rng of [seeded(1), seeded(9), () => 0, () => 0.999999]) {
    const a = makeArrivals(rng)
    expect(a).toHaveLength(OBSTACLES)
    for (let i = 1; i < a.length; i++) expect(a[i] - a[i - 1]).toBeGreaterThanOrEqual(JUMP_MS + 150)
    // 한 사람의 한 판은 40초를 넘지 않는다
    expect(a[a.length - 1]).toBeLessThan(40000)
  }
  expect(makeArrivals(seeded(4))).toEqual(makeArrivals(seeded(4)))
})

test('땅은 점점 빨리 흐른다', () => {
  const early = distanceAt(1000) - distanceAt(0)
  const late = distanceAt(30000) - distanceAt(29000)
  expect(late).toBeGreaterThan(early * 1.5)
})

test('장애물은 도착 시각에 내 자리에 온다', () => {
  expect(obstacleX(5000, 5000)).toBeCloseTo(PLAYER_X, 10)
  expect(obstacleX(5000, 4000)).toBeGreaterThan(PLAYER_X)
  expect(obstacleX(5000, 6000)).toBeLessThan(PLAYER_X)
})

test('점프는 0.5초짜리 포물선', () => {
  expect(jumpHeight(null)).toBe(0)
  expect(jumpHeight(0)).toBe(0)
  expect(jumpHeight(JUMP_MS / 2)).toBeCloseTo(JUMP_HEIGHT, 10)
  expect(jumpHeight(JUMP_MS / 4)).toBeCloseTo(JUMP_HEIGHT * 0.75, 10)
  expect(jumpHeight(JUMP_MS)).toBe(0)
  expect(jumpHeight(JUMP_MS + 100)).toBe(0)
})

test('충돌 판정: 가로로 겹치고 장애물보다 낮을 때만', () => {
  expect(hits(PLAYER_X, 0)).toBe(true)
  expect(hits(PLAYER_X, OBSTACLE_H - 1)).toBe(true)
  expect(hits(PLAYER_X, OBSTACLE_H)).toBe(false)
  expect(hits(PLAYER_X + 13, 0)).toBe(true)
  expect(hits(PLAYER_X + 14, 0)).toBe(false)
  expect(hits(PLAYER_X - 14, 0)).toBe(false)
  expect(anyHit([5000, 7000], 5000, 0)).toBe(true)
  expect(anyHit([5000, 7000], 5000, JUMP_HEIGHT)).toBe(false)
  expect(anyHit([5000, 7000], 6000, 0)).toBe(false)
})

test('넘은 개수는 내 뒤로 지나간 장애물 수', () => {
  const a = [2000, 3000, 4000]
  expect(clearedCount(a, 1900)).toBe(0)
  expect(clearedCount(a, 2000)).toBe(0)
  expect(clearedCount(a, 2200)).toBe(1)
  expect(clearedCount(a, 4200)).toBe(3)
})

test('화면 안에 있는 장애물만 그린다', () => {
  const far = visibleObstacles([20000], 0)
  expect(far).toHaveLength(0)
  const near = visibleObstacles([2000], 1500)
  expect(near).toHaveLength(1)
  expect(near[0].x).toBeLessThan(FIELD_W)
})

test('기록 문구', () => {
  expect(recordText({ piece, n: 12 })).toBe('12개')
  expect(recordText({ piece, n: OBSTACLES })).toBe('30개 (모두 넘음)')
  expect(whyText({ piece, n: 3 })).toBe('3개로 가장 적게 넘음')
})
