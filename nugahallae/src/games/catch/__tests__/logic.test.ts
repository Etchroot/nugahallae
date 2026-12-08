import { test, expect } from 'vitest'
import {
  BASKET_HALF,
  BASKET_Y,
  DURATION_MS,
  FIELD_W,
  FRUITS,
  ITEM_R,
  clampBasketX,
  dropY,
  isCaught,
  landTime,
  makeDrops,
  recordText,
  scoreOf,
  visibleDrops,
  whyText,
} from '../logic'
import type { Drop } from '../logic'
import { drawPieces } from '../../../domain/pieces'

function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}
const [piece] = drawPieces(2, () => 0.5)
const drop = (over: Partial<Drop> = {}): Drop => ({ at: 0, x: 100, speed: 0.2, kind: 'fruit', look: 0, ...over })

test('같은 rng면 같은 일정, 모두 15초 안에 바구니 높이에 닿는다', () => {
  for (const seed of [1, 8, 77]) {
    const a = makeDrops(seeded(seed))
    expect(makeDrops(seeded(seed))).toEqual(a)
    expect(a.length).toBeGreaterThanOrEqual(15)
    expect(a.length).toBeLessThanOrEqual(32)
    expect(a[0].kind).toBe('fruit')
    for (const d of a) {
      expect(landTime(d)).toBeLessThanOrEqual(DURATION_MS)
      expect(d.x).toBeGreaterThanOrEqual(ITEM_R)
      expect(d.x).toBeLessThanOrEqual(FIELD_W - ITEM_R)
      expect(d.look).toBeLessThan(FRUITS.length)
    }
    // 과일이 돌보다 많다
    expect(a.filter((d) => d.kind === 'fruit').length).toBeGreaterThan(a.length / 2)
  }
})

test('바구니 높이에 닿는 시각과 위치', () => {
  const d = drop({ at: 1000 })
  expect(dropY(d, 999)).toBeNull()
  expect(dropY(d, 1000)).toBe(-ITEM_R)
  expect(dropY(d, landTime(d))).toBeCloseTo(BASKET_Y, 8)
})

test('바구니 폭 안에 떨어지면 받는다', () => {
  const d = drop({ x: 100 })
  expect(isCaught(d, 100)).toBe(true)
  expect(isCaught(d, 100 + BASKET_HALF)).toBe(true)
  expect(isCaught(d, 100 + BASKET_HALF + 1)).toBe(false)
  expect(isCaught(d, 100 - BASKET_HALF - 1)).toBe(false)
})

test('과일 +1, 돌 -1', () => {
  expect(scoreOf(drop())).toBe(1)
  expect(scoreOf(drop({ kind: 'rock' }))).toBe(-1)
})

test('바구니는 무대 밖으로 나가지 않는다', () => {
  expect(clampBasketX(-10)).toBe(BASKET_HALF)
  expect(clampBasketX(1000)).toBe(FIELD_W - BASKET_HALF)
})

test('받은 것과 바닥을 지난 것은 그리지 않는다', () => {
  const ds = [drop(), drop({ x: 200 })]
  expect(visibleDrops(ds, 500, new Set())).toHaveLength(2)
  expect(visibleDrops(ds, 500, new Set([0])).map((v) => v.i)).toEqual([1])
  expect(visibleDrops(ds, 5000, new Set())).toHaveLength(0)
})

test('기록 문구(음수 점수 포함)', () => {
  expect(recordText({ piece, n: 12 })).toBe('12점')
  expect(recordText({ piece, n: -2 })).toBe('-2점')
  expect(whyText({ piece, n: 3 })).toBe('3점, 가장 낮음')
})
