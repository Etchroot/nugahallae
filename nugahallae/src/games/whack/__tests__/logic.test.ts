import { test, expect } from 'vitest'
import { DURATION_MS, HOLES, SHOW_MS, hitIndex, isUp, makeSchedule, recordText, scoreAfter, visibleAt, whyText } from '../logic'
import { drawPieces } from '../../../domain/pieces'

function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

test('같은 rng면 같은 일정이 나온다', () => {
  expect(makeSchedule(seeded(7))).toEqual(makeSchedule(seeded(7)))
})

test('일정: 10초 안에 모두 들어가고, 한 번에 1~2마리, 같은 무리는 다른 구멍', () => {
  for (const seed of [1, 2, 3, 99]) {
    const s = makeSchedule(seeded(seed))
    expect(s.length).toBeGreaterThanOrEqual(10)
    const byTime = new Map<number, number[]>()
    for (const m of s) {
      expect(m.hole).toBeGreaterThanOrEqual(0)
      expect(m.hole).toBeLessThan(HOLES)
      expect(m.at + SHOW_MS).toBeLessThanOrEqual(DURATION_MS)
      byTime.set(m.at, [...(byTime.get(m.at) ?? []), m.hole])
    }
    const times = [...byTime.keys()].sort((a, b) => a - b)
    for (let i = 1; i < times.length; i++) expect(times[i] - times[i - 1]).toBeGreaterThanOrEqual(SHOW_MS)
    for (const holes of byTime.values()) {
      expect(holes.length).toBeLessThanOrEqual(2)
      expect(new Set(holes).size).toBe(holes.length)
    }
  }
})

test('rng가 1에 가까워도 구멍 번호가 범위를 넘지 않는다', () => {
  for (const m of makeSchedule(() => 0.999999)) expect(m.hole).toBeLessThan(HOLES)
  for (const m of makeSchedule(() => 0)) expect(m.hole).toBeGreaterThanOrEqual(0)
})

test('나와 있는 시간은 0.7초', () => {
  const m = { at: 1000, hole: 3 }
  expect(isUp(m, 999)).toBe(false)
  expect(isUp(m, 1000)).toBe(true)
  expect(isUp(m, 1699)).toBe(true)
  expect(isUp(m, 1700)).toBe(false)
})

test('누른 구멍에 두더지가 있을 때만 잡히고, 잡은 두더지는 다시 안 잡힌다', () => {
  const s = [
    { at: 1000, hole: 3 },
    { at: 1000, hole: 5 },
  ]
  const caught = new Set<number>()
  expect(hitIndex(s, 1200, 4, caught)).toBe(-1)
  expect(hitIndex(s, 900, 3, caught)).toBe(-1)
  expect(hitIndex(s, 1200, 3, caught)).toBe(0)
  caught.add(0)
  expect(hitIndex(s, 1200, 3, caught)).toBe(-1)
  expect(visibleAt(s, 1200, caught)).toEqual([1])
  expect(visibleAt(s, 1800, caught)).toEqual([])
})

test('잡으면 +1, 빈 구멍은 -1(바닥 0)', () => {
  expect(scoreAfter(3, true)).toBe(4)
  expect(scoreAfter(3, false)).toBe(2)
  expect(scoreAfter(0, false)).toBe(0)
})

test('기록 문구', () => {
  const [piece] = drawPieces(2, () => 0.5)
  expect(recordText({ piece, n: 7 })).toBe('7마리')
  expect(whyText({ piece, n: 0 })).toBe('0마리로 가장 적음')
})
