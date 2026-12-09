import { test, expect } from 'vitest'
import {
  FLICK_GAIN,
  FRICTION,
  OUT,
  TARGET,
  V_MAX,
  flickSpeed,
  isOut,
  makeRecord,
  missOf,
  missText,
  recordText,
  slideAt,
  slideMs,
  stopDistance,
  whyText,
} from '../logic'
import { drawPieces } from '../../../domain/pieces'

const piece = drawPieces(2, () => 0.5)

test('손가락 빠르기 → 처음 속도(위로 민 것만, 상한 있음)', () => {
  // 길 400px에서 100ms 동안 100px → 1초에 길의 2.5배 → 2.5 × 0.2 = 0.5
  expect(flickSpeed(100, 100, 400)).toBeCloseTo(2.5 * FLICK_GAIN, 10)
  expect(flickSpeed(50, 100, 400)).toBeCloseTo(0.25, 10)
  expect(flickSpeed(100, 200, 400)).toBeCloseTo(0.25, 10)
  expect(flickSpeed(400, 50, 400)).toBe(V_MAX)
  // 길 320px 기준: 가벼운 밀기(초당 1430px)가 과녁, 초당 1600px를 넘으면 길 밖
  expect(missOf(flickSpeed(143, 100, 320))).toBeLessThan(1)
  expect(isOut(flickSpeed(170, 100, 320))).toBe(true)
  expect(flickSpeed(-80, 100, 400)).toBe(0)
  expect(flickSpeed(5, 100, 400)).toBe(0)
  expect(flickSpeed(100, 100, 0)).toBe(0)
  // 시간이 0에 가까워도 값이 튀지 않는다
  expect(flickSpeed(20, 0, 400)).toBeLessThanOrEqual(V_MAX)
})

test('멈추는 위치는 처음 속도로 바로 정해진다', () => {
  expect(stopDistance(0)).toBe(0)
  expect(stopDistance(1)).toBeCloseTo(1, 10)
  expect(stopDistance(Math.sqrt(2 * FRICTION * TARGET))).toBeCloseTo(TARGET, 10)
  expect(isOut(1)).toBe(false)
  expect(isOut(1.01)).toBe(true)
})

test('애니메이션 위치는 서서히 느려지다 멈출 위치에서 끝난다', () => {
  const v = 0.9
  expect(slideMs(v)).toBeCloseTo(1800, 6)
  expect(slideAt(v, 0)).toBe(0)
  expect(slideAt(v, slideMs(v))).toBeCloseTo(stopDistance(v), 10)
  expect(slideAt(v, 99999)).toBeCloseTo(stopDistance(v), 10)
  const d1 = slideAt(v, 300) - slideAt(v, 0)
  const d2 = slideAt(v, 1500) - slideAt(v, 1200)
  expect(d1).toBeGreaterThan(d2)
  let prev = -1
  for (let t = 0; t <= 1800; t += 50) {
    const p = slideAt(v, t)
    expect(p).toBeGreaterThanOrEqual(prev)
    prev = p
  }
})

test('길 밖으로 나가는 돌은 끝 선을 넘는 순간까지만 움직인다', () => {
  expect(slideMs(V_MAX)).toBeLessThan((V_MAX / FRICTION) * 1000)
  expect(slideAt(V_MAX, slideMs(V_MAX))).toBeCloseTo(1, 10)
})

test('기록은 과녁 중심과의 거리(%), 길 밖이면 100', () => {
  expect(missOf(Math.sqrt(2 * FRICTION * TARGET))).toBe(0)
  expect(missOf(0.9)).toBe(1)
  expect(missOf(0.6)).toBe(44)
  expect(missOf(1)).toBe(20)
  expect(missOf(1.1)).toBe(OUT)
  expect(missOf(V_MAX)).toBe(OUT)
})

test('두 번 중 더 좋은 기록을 쓴다', () => {
  expect(makeRecord(piece[0], [44, 1]).best).toBe(1)
  expect(makeRecord(piece[0], [OUT, 30]).best).toBe(30)
  expect(makeRecord(piece[0], [OUT, OUT]).best).toBe(OUT)
})

test('문구', () => {
  expect(missText(12.3)).toBe('12.3칸')
  expect(missText(OUT)).toBe('길 밖')
  expect(recordText(makeRecord(piece[0], [44, 1]))).toBe('과녁에서 1.0칸')
  expect(recordText(makeRecord(piece[0], [OUT, OUT]))).toBe('길 밖')
  expect(whyText(makeRecord(piece[0], [44, 50]))).toBe('과녁에서 44.0칸 벗어남')
  expect(whyText(makeRecord(piece[0], [OUT, OUT]))).toBe('두 번 다 길 밖')
})
