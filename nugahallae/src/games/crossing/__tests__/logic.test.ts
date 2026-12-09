import { test, expect } from 'vitest'
import {
  GOAL_ROW, LANE_COUNT, LIMIT_MS, PLAYER_W, PLAYER_X, ROW_COUNT, carsAt, hitAtRow, hitsCar, makeLaneSets, makeLanes, makeRecord,
  recordText, scoreOf, whyText,
} from '../logic'
import type { Lane } from '../logic'
import { drawPieces } from '../../../domain/pieces'

const pieces = drawPieces(2, () => 0.5)
const seeded = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0
  return seed / 4294967296
}

test('차선 5개, 줄은 출발·차선·도착 7줄', () => {
  expect(LANE_COUNT).toBe(5)
  expect(GOAL_ROW).toBe(6)
  expect(ROW_COUNT).toBe(7)
})

test('차선은 번갈아 반대 방향이고, 차 사이로 지나갈 틈이 있다', () => {
  for (const rng of [seeded(1), seeded(42), () => 0, () => 0.999999]) {
    const lanes = makeLanes(rng)
    expect(lanes).toHaveLength(5)
    lanes.forEach((l, i) => {
      expect(Math.sign(l.speed)).toBe(i % 2 === 0 ? 1 : -1)
      expect(Math.abs(l.speed)).toBeGreaterThanOrEqual(0.22)
      expect(Math.abs(l.speed)).toBeLessThanOrEqual(0.42)
      // 틈이 내 동물 너비의 두 배보다 넓다
      expect(l.period - l.carW).toBeGreaterThan(PLAYER_W * 2)
      expect(l.offset).toBeGreaterThanOrEqual(0)
      expect(l.offset).toBeLessThanOrEqual(l.period)
    })
  }
  expect(makeLanes(seeded(7))).toEqual(makeLanes(seeded(7)))
})

test('사람마다 속도·간격은 같고 차의 출발 위치만 다르다', () => {
  const sets = makeLaneSets(4, seeded(9))
  expect(sets).toHaveLength(4)
  expect(sets[0]).toEqual(makeLanes(seeded(9)))
  for (let p = 1; p < sets.length; p++) {
    sets[p].forEach((l, i) => {
      expect([l.speed, l.period, l.carW]).toEqual([sets[0][i].speed, sets[0][i].period, sets[0][i].carW])
      expect(l.offset).toBeGreaterThanOrEqual(0)
      expect(l.offset).toBeLessThanOrEqual(l.period)
    })
    expect(sets[p].map((l) => l.offset)).not.toEqual(sets[p - 1].map((l) => l.offset))
  }
})

test('차 위치는 시간에 비례해 움직이고 간격마다 되풀이된다', () => {
  const lane: Lane = { speed: 0.25, period: 0.5, carW: 0.2, offset: 0 }
  expect(carsAt(lane, 0)).toEqual([0, 0.5])
  const at1 = carsAt(lane, 1000)
  // -0.25에 있는 차(너비 0.2)는 아직 길 밖이라 빠진다
  expect(at1).toHaveLength(2)
  expect(at1[0]).toBeCloseTo(0.25, 10)
  expect(at1[1]).toBeCloseTo(0.75, 10)
  expect(carsAt(lane, 1400)[0]).toBeCloseTo(-0.15, 10)
  // 한 간격만큼 지나면 같은 그림
  carsAt(lane, 2000).forEach((x, i) => expect(x).toBeCloseTo(carsAt(lane, 0)[i], 10))
  const back: Lane = { speed: -0.25, period: 0.5, carW: 0.2, offset: 0 }
  expect(carsAt(back, 400)[0]).toBeCloseTo(-0.1, 10)
  expect(carsAt(back, 400)[1]).toBeCloseTo(0.4, 10)
  // 길 밖으로 완전히 나간 차는 빠진다
  for (let ms = 0; ms < 5000; ms += 37) {
    for (const x of carsAt(lane, ms)) {
      expect(x + lane.carW).toBeGreaterThan(0)
      expect(x).toBeLessThan(1)
    }
  }
})

test('닿음 판정: 차가 내 동물 자리와 겹칠 때만', () => {
  const lane: Lane = { speed: 0.1, period: 2, carW: 0.2, offset: 0 }
  // 차 [0, 0.2] → 내 자리 [0.45, 0.55]와 떨어져 있다
  expect(hitsCar(lane, 0)).toBe(false)
  // 3초 뒤 차 [0.3, 0.5] → 겹친다
  expect(hitsCar(lane, 3000)).toBe(true)
  // 5.6초 뒤 차 [0.56, 0.76] → 지나갔다
  expect(hitsCar(lane, 5600)).toBe(false)
  expect(PLAYER_X).toBe(0.5)
})

test('출발선과 도착은 언제나 안전하다', () => {
  const lanes = makeLanes(seeded(3))
  for (let ms = 0; ms < LIMIT_MS; ms += 250) {
    expect(hitAtRow(lanes, 0, ms)).toBe(false)
    expect(hitAtRow(lanes, GOAL_ROW, ms)).toBe(false)
  }
  const busy: Lane[] = lanes.map(() => ({ speed: 0, period: 1, carW: 1, offset: 0 }))
  expect(hitAtRow(busy, 1, 0)).toBe(true)
  expect(hitAtRow(busy, 5, 0)).toBe(true)
})

test('기록: 건너면 시간, 못 건너면 30초와 남은 칸', () => {
  const ok = makeRecord(pieces[0], 7654.3, GOAL_ROW)
  expect(ok).toEqual({ piece: pieces[0], ms: 7654, left: 0 })
  expect(recordText(ok)).toBe('7.65초')
  expect(whyText(ok)).toBe('7.65초로 가장 오래 걸림')
  const late = makeRecord(pieces[1], LIMIT_MS, 2)
  expect(late).toEqual({ piece: pieces[1], ms: LIMIT_MS, left: 4 })
  expect(recordText(late)).toBe('30초 (4칸 남음)')
  expect(whyText(late)).toBe('끝까지 못 건넘')
  expect(scoreOf(late)).toBeGreaterThan(scoreOf(makeRecord(pieces[0], LIMIT_MS, GOAL_ROW)))
  expect(scoreOf(makeRecord(pieces[0], LIMIT_MS, 0))).toBeGreaterThan(scoreOf(late))
})
