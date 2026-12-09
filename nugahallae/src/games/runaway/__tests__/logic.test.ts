import { test, expect } from 'vitest'
import {
  HITS, LIMIT_MS, MAX_STAY_MS, MIN_JUMP, MIN_STAY_MS, makeRecord, makeStays, makeSteps, recordText, scoreOf, stepIndexAt,
  whyText,
} from '../logic'
import { drawPieces } from '../../../domain/pieces'

const pieces = drawPieces(2, () => 0.5)
const seeded = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0
  return seed / 4294967296
}

test('자리 순서: 0.45~0.8초씩 머물고 30초를 빈틈없이 채운다', () => {
  for (const rng of [seeded(1), seeded(77), () => 0.5, () => 0, () => 0.999999]) {
    const steps = makeSteps(rng)
    expect(steps[0].at).toBe(0)
    expect(steps[steps.length - 1].until).toBeGreaterThanOrEqual(LIMIT_MS)
    steps.forEach((s, i) => {
      const stay = s.until - s.at
      expect(stay).toBeGreaterThanOrEqual(MIN_STAY_MS)
      expect(stay).toBeLessThanOrEqual(MAX_STAY_MS)
      expect(s.x).toBeGreaterThanOrEqual(0)
      expect(s.x).toBeLessThanOrEqual(1)
      expect(s.y).toBeGreaterThanOrEqual(0)
      expect(s.y).toBeLessThanOrEqual(1)
      if (i > 0) {
        expect(s.at).toBe(steps[i - 1].until)
        expect(Math.hypot(s.x - steps[i - 1].x, s.y - steps[i - 1].y)).toBeGreaterThanOrEqual(MIN_JUMP)
      }
    })
  }
})

test('같은 rng면 같은 순서', () => {
  expect(makeSteps(seeded(5))).toEqual(makeSteps(seeded(5)))
})

test('시간 → 자리 번호', () => {
  const steps = makeSteps(seeded(3))
  expect(stepIndexAt(steps, 0)).toBe(0)
  expect(stepIndexAt(steps, steps[0].until - 1)).toBe(0)
  expect(stepIndexAt(steps, steps[0].until)).toBe(1)
  expect(stepIndexAt(steps, steps[4].at + 10)).toBe(4)
  expect(stepIndexAt(steps, LIMIT_MS * 3)).toBe(steps.length - 1)
  expect(stepIndexAt(steps, -5)).toBe(0)
})

test('기록: 다섯 번 누르면 시간, 못 누르면 30초와 누른 횟수', () => {
  const ok = makeRecord(pieces[0], 4321.4, HITS)
  expect(ok).toEqual({ piece: pieces[0], ms: 4321, hits: 5 })
  expect(recordText(ok)).toBe('4.32초')
  expect(whyText(ok)).toBe('4.32초로 가장 느림')
  const late = makeRecord(pieces[1], 30000, 3)
  expect(recordText(late)).toBe('30초 (3번 누름)')
  expect(whyText(late)).toBe('3번만 누름')
  expect(scoreOf(late)).toBeGreaterThan(scoreOf(makeRecord(pieces[0], LIMIT_MS, HITS)))
  expect(scoreOf(makeRecord(pieces[0], LIMIT_MS, 1))).toBeGreaterThan(scoreOf(late))
})

test('머무는 시간을 넘기면 자리만 새로 뽑는다', () => {
  const rng = seeded(11)
  const stays = makeStays(rng)
  const a = makeSteps(rng, stays)
  const b = makeSteps(rng, stays)
  expect(a.map((s) => s.until - s.at)).toEqual(stays)
  expect(b.map((s) => s.until)).toEqual(a.map((s) => s.until))
  expect(b.map((s) => s.x)).not.toEqual(a.map((s) => s.x))
})
