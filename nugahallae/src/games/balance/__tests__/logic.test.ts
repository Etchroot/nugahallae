import { test, expect } from 'vitest'
import {
  GRAVITY,
  LIMIT_MS,
  MAX_ANGLE,
  START,
  TILT_RATE,
  WIND_SEG_MS,
  isOff,
  makeWind,
  recordText,
  step,
  whyText,
  windAt,
} from '../logic'
import type { BallState, Input } from '../logic'
import { drawPieces } from '../../../domain/pieces'

const piece = drawPieces(2, () => 0.5)

/** 같은 입력을 ms 동안 dt(초) 스텝으로 계속 넣는다 */
const run = (s: BallState, input: Input, wind: number, ms: number, dt = 0.01) => {
  for (let t = 0; t < ms; t += dt * 1000) s = step(s, input, wind, dt)
  return s
}

test('바람 일정은 rng로 정해지고 상한(20초)을 덮는다. 뒤로 갈수록 세질 수 있다', () => {
  const w = makeWind(() => 0.5)
  expect(LIMIT_MS).toBe(20000)
  expect(w.length * WIND_SEG_MS).toBeGreaterThanOrEqual(LIMIT_MS)
  expect(w).toEqual(makeWind(() => 0.5))
  expect(w.every((v) => v > 0)).toBe(true)
  expect(makeWind(() => 0.2).every((v) => v < 0)).toBe(true)
  expect(Math.abs(w[w.length - 1])).toBeGreaterThan(Math.abs(w[0]))
  // 버튼으로 이길 수 있는 세기
  for (const v of makeWind(() => 0.999)) expect(Math.abs(v)).toBeLessThan(TILT_RATE)
})

test('시각 → 그 구간의 바람', () => {
  const w = [0.1, -0.2, 0.3]
  expect(windAt(w, 0)).toBe(0.1)
  expect(windAt(w, WIND_SEG_MS - 1)).toBe(0.1)
  expect(windAt(w, WIND_SEG_MS)).toBe(-0.2)
  expect(windAt(w, WIND_SEG_MS * 10)).toBe(0.3)
  expect(windAt([], 100)).toBe(0)
})

test('입력도 바람도 없으면 그대로 있다', () => {
  expect(run(START, 0, 0, 3000)).toEqual(START)
})

test('누르는 쪽으로 기울고, 기운 쪽으로 공이 점점 빨리 굴러간다', () => {
  const r = step(START, 1, 0, 0.1)
  expect(r.angle).toBeCloseTo(TILT_RATE * 0.1, 10)
  expect(r.v).toBeCloseTo(GRAVITY * Math.sin(r.angle) * 0.1, 10)
  const a = run(START, 1, 0, 300)
  const b = run(START, 1, 0, 600)
  expect(a.x).toBeGreaterThan(0)
  expect(b.v).toBeGreaterThan(a.v)
  const l = run(START, -1, 0, 300)
  expect(l.angle).toBeCloseTo(-a.angle, 10)
  expect(l.x).toBeCloseTo(-a.x, 10)
})

test('기울기는 상한에서 멈춘다', () => {
  expect(run(START, 1, 0, 5000).angle).toBe(MAX_ANGLE)
  expect(run(START, -1, 0, 5000).angle).toBe(-MAX_ANGLE)
})

test('바람만으로도 기울고, 반대로 누르면 버틴다', () => {
  expect(run(START, 0, 0.2, 500).angle).toBeCloseTo(0.1, 10)
  expect(run(START, -1, TILT_RATE, 500).angle).toBeCloseTo(0, 10)
})

test('dt를 잘게 나눠도 결과가 거의 같다', () => {
  const coarse = run(START, 1, 0.1, 400, 0.01)
  const fine = run(START, 1, 0.1, 400, 0.001)
  expect(coarse.x).toBeCloseTo(fine.x, 1)
  expect(coarse.angle).toBeCloseTo(fine.angle, 5)
})

test('막대 끝을 넘으면 떨어진 것', () => {
  expect(isOff({ angle: 0, x: 1, v: 0 })).toBe(false)
  expect(isOff({ angle: 0, x: 1.01, v: 0 })).toBe(true)
  expect(isOff({ angle: 0, x: -1.01, v: 0 })).toBe(true)
  expect(isOff(run(START, 1, 0, 5000))).toBe(true)
})

test('문구', () => {
  expect(recordText({ piece: piece[0], ms: 12340 })).toBe('12.34초')
  expect(whyText({ piece: piece[0], ms: 2500 })).toBe('2.50초 만에 떨어뜨림')
})
