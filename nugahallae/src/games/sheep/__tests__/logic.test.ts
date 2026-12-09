import { test, expect } from 'vitest'
import {
  CROSS_MAX,
  CROSS_MIN,
  FENCE_X,
  LANES,
  TURN_X,
  clampGuess,
  makeRecord,
  makeSchedule,
  makeSchedules,
  recordText,
  sheepPos,
  whyText,
} from '../logic'
import type { Sheep } from '../logic'
import { drawPieces } from '../../../domain/pieces'

const pieces = drawPieces(2, () => 0.5)

function seeded(seed: number) {
  // 이웃한 seed끼리 첫 값이 비슷해지지 않게 한 번 섞는다
  let s = (seed * 2654435761) % 4294967296
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

test('넘는 양은 9~18마리, 되돌아가는 양은 2~4마리, 전체 길이는 10초 안팎', () => {
  let packs = 0
  for (let seed = 1; seed <= 200; seed++) {
    const sc = makeSchedule(seeded(seed))
    expect(sc.crossed).toBeGreaterThanOrEqual(CROSS_MIN)
    expect(sc.crossed).toBeLessThanOrEqual(CROSS_MAX)
    expect(sc.sheep.filter((s) => !s.turns)).toHaveLength(sc.crossed)
    const turns = sc.sheep.filter((s) => s.turns).length
    expect(turns).toBeGreaterThanOrEqual(2)
    expect(turns).toBeLessThanOrEqual(4)
    expect(sc.total).toBeGreaterThan(7000)
    expect(sc.total).toBeLessThan(12500)
    for (const s of sc.sheep) {
      expect(s.at).toBeGreaterThanOrEqual(0)
      expect(s.at + s.dur).toBeLessThanOrEqual(sc.total)
      expect(s.lane).toBeGreaterThanOrEqual(0)
      expect(s.lane).toBeLessThan(LANES)
    }
    for (let i = 1; i < sc.sheep.length; i++) {
      if (sc.sheep[i].at - sc.sheep[i - 1].at < 200) packs++
    }
  }
  // 가끔은 여러 마리가 붙어서 지나간다
  expect(packs).toBeGreaterThan(100)
  expect(makeSchedule(() => 0).crossed).toBe(9)
  expect(makeSchedule(() => 0.9999).crossed).toBe(18)
})

test('넘는 양: 왼쪽 밖에서 오른쪽 밖으로, 울타리에서 가장 높이 뛴다', () => {
  const s: Sheep = { id: 0, at: 1000, dur: 1000, lane: 0, turns: false }
  expect(sheepPos(s, 999)).toBeNull()
  expect(sheepPos(s, 2001)).toBeNull()
  expect(sheepPos(s, 1000)?.x).toBeLessThan(0)
  expect(sheepPos(s, 2000)?.x).toBeGreaterThan(1)
  const mid = sheepPos(s, 1500)
  expect(mid?.x).toBeCloseTo(FENCE_X, 10)
  expect(mid?.hop).toBeCloseTo(1, 10)
  expect(mid?.back).toBe(false)
  expect(sheepPos(s, 1200)?.hop).toBe(0)
})

test('되돌아가는 양: 울타리 앞까지만 갔다가 왼쪽으로 돌아간다', () => {
  const s: Sheep = { id: 0, at: 0, dur: 1000, lane: 0, turns: true }
  let maxX = -1
  for (let t = 0; t <= 1000; t += 10) {
    const p = sheepPos(s, t)
    expect(p).not.toBeNull()
    maxX = Math.max(maxX, p?.x ?? 0)
    expect(p?.hop).toBe(0)
  }
  expect(maxX).toBeCloseTo(TURN_X, 10)
  expect(maxX).toBeLessThan(FENCE_X)
  expect(sheepPos(s, 200)?.back).toBe(false)
  expect(sheepPos(s, 800)?.back).toBe(true)
  expect(sheepPos(s, 1000)?.x).toBeLessThan(0)
})

test('답 범위와 기록 문구', () => {
  expect(clampGuess(-1)).toBe(0)
  expect(clampGuess(41)).toBe(40)
  const r = makeRecord(pieces[0], 11, 14)
  expect(r.err).toBe(3)
  expect(recordText(r)).toBe('11마리 / 정답 14')
  expect(whyText(r)).toBe('3마리 차이')
})

test('사람 수만큼 서로 다른 양 떼를 만든다', () => {
  let seed = 7
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296
    return seed / 4294967296
  }
  const list = makeSchedules(rng, 4)
  expect(list).toHaveLength(4)
  expect(new Set(list.map((s) => JSON.stringify(s.sheep))).size).toBe(4)
  for (const s of list) {
    expect(s.crossed).toBe(s.sheep.filter((x) => !x.turns).length)
    expect(s.crossed).toBeGreaterThanOrEqual(CROSS_MIN)
    expect(s.crossed).toBeLessThanOrEqual(CROSS_MAX)
  }
})
