import { test, expect } from 'vitest'
import { MAX_MS, MIN_MS, SEGMENTS, SLOT_MS, finishedCount, makeRace, positionAt } from '../logic'

const lcg = (seed: number) => {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return s / 2147483647
  }
}

test('도착 시각은 6~9초 안에서 모두 다르고 꼴찌가 가장 늦다', () => {
  for (const rng of [() => 0, () => 0.5, () => 0.999999, lcg(1), lcg(77)]) {
    const race = makeRace(10, rng)
    const times = race.runners.map((r) => r.finishMs)
    expect(new Set(times).size).toBe(10)
    for (const t of times) {
      expect(t).toBeGreaterThanOrEqual(MIN_MS)
      expect(t).toBeLessThanOrEqual(MAX_MS)
    }
    expect(race.endMs).toBe(Math.max(...times))
    expect(race.runners[race.loser].finishMs).toBe(race.endMs)
    expect(race.ranks[race.loser]).toBe(10)
    expect([...race.ranks].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    const sorted = [...times].sort((a, b) => a - b)
    for (let i = 1; i < sorted.length; i++) expect(sorted[i] - sorted[i - 1]).toBeGreaterThanOrEqual(SLOT_MS)
  }
})

test('같은 rng면 같은 경주가 만들어진다(시작할 때 결과가 정해진다)', () => {
  expect(makeRace(5, lcg(42))).toEqual(makeRace(5, lcg(42)))
})

test('구간 시각은 늘어나기만 하고 마지막이 도착 시각', () => {
  const race = makeRace(4, lcg(9))
  for (const r of race.runners) {
    expect(r.cuts).toHaveLength(SEGMENTS)
    for (let k = 1; k < SEGMENTS; k++) expect(r.cuts[k]).toBeGreaterThan(r.cuts[k - 1])
    expect(r.cuts[SEGMENTS - 1]).toBe(r.finishMs)
  }
})

test('위치는 0에서 1까지 뒤로 가지 않고, 구간 경계에서 정확하다', () => {
  const r = makeRace(3, lcg(5)).runners[0]
  expect(positionAt(r, -10)).toBe(0)
  expect(positionAt(r, 0)).toBe(0)
  expect(positionAt(r, r.cuts[0])).toBeCloseTo(1 / SEGMENTS)
  expect(positionAt(r, r.cuts[2])).toBeCloseTo(3 / SEGMENTS)
  expect(positionAt(r, r.cuts[0] / 2)).toBeCloseTo(0.5 / SEGMENTS)
  expect(positionAt(r, r.finishMs)).toBe(1)
  expect(positionAt(r, r.finishMs + 5000)).toBe(1)
  let prev = 0
  for (let t = 0; t <= r.finishMs; t += 50) {
    const p = positionAt(r, t)
    expect(p).toBeGreaterThanOrEqual(prev)
    prev = p
  }
})

test('구간마다 속도가 달라진다', () => {
  const r = makeRace(2, lcg(11)).runners[0]
  const spans = r.cuts.map((c, k) => Math.round(c - (k === 0 ? 0 : r.cuts[k - 1])))
  expect(new Set(spans).size).toBeGreaterThan(1)
})

test('들어온 주자 수', () => {
  const race = makeRace(3, lcg(3))
  expect(finishedCount(race, 0)).toBe(0)
  expect(finishedCount(race, race.endMs - 1)).toBe(2)
  expect(finishedCount(race, race.endMs)).toBe(3)
})
