import { test, expect } from 'vitest'
import {
  DEAD_ZONE_MIN_PX,
  SPIN_ZERO,
  angleOf,
  deadZoneRadius,
  inDeadZone,
  normDelta,
  recordText,
  spunDeg,
  stepSpin,
  turnsOf,
  whyText,
} from '../logic'
import { drawPieces } from '../../../domain/pieces'

const [piece] = drawPieces(2, () => 0.5)

test('각도: 오른쪽 0도, 아래 90도, 왼쪽 ±180도, 위 -90도', () => {
  expect(angleOf(50, 50, 150, 50)).toBeCloseTo(0, 10)
  expect(angleOf(50, 50, 50, 150)).toBeCloseTo(90, 10)
  expect(Math.abs(angleOf(50, 50, -50, 50))).toBeCloseTo(180, 10)
  expect(angleOf(50, 50, 50, -50)).toBeCloseTo(-90, 10)
})

test('각도 차는 -180 이상 180 미만으로 정규화된다', () => {
  expect(normDelta(10)).toBe(10)
  expect(normDelta(-10)).toBe(-10)
  expect(normDelta(350)).toBe(-10)
  expect(normDelta(-350)).toBe(10)
  expect(normDelta(180)).toBe(-180)
  expect(normDelta(540)).toBe(-180)
  expect(normDelta(720)).toBe(0)
})

test('한쪽으로 가장 멀리 돌린 만큼만 센다. 되돌아간 구간은 더해지지 않는다', () => {
  const fwd = stepSpin(SPIN_ZERO, 0, 30)
  expect(spunDeg(fwd)).toBe(30)
  const back = stepSpin(fwd, 30, 0)
  expect(spunDeg(back)).toBe(30)
  // 좌우로 흔들면 흔든 폭에서 멈춘다
  let s = SPIN_ZERO
  for (let k = 0; k < 50; k++) {
    s = stepSpin(s, -30, 30)
    s = stepSpin(s, 30, -30)
  }
  expect(spunDeg(s)).toBe(60)
  // 어느 방향이든 같은 만큼
  expect(spunDeg(stepSpin(SPIN_ZERO, 0, -90))).toBe(90)
  // ±180도 경계를 넘어도 작은 각도로 센다
  expect(spunDeg(stepSpin(SPIN_ZERO, 170, -170))).toBeCloseTo(20, 10)
  expect(spunDeg(stepSpin(SPIN_ZERO, -170, 170))).toBeCloseTo(20, 10)
})

test('한 바퀴를 30도씩 돌면 360도가 쌓인다', () => {
  let total = 0
  let spin = SPIN_ZERO
  let prev = angleOf(0, 0, 100, 0)
  for (let k = 1; k <= 12; k++) {
    const rad = (k * 30 * Math.PI) / 180
    const a = angleOf(0, 0, 100 * Math.cos(rad), 100 * Math.sin(rad))
    spin = stepSpin(spin, prev, a)
    total = spunDeg(spin)
    prev = a
  }
  expect(total).toBeCloseTo(360, 8)
  expect(turnsOf(total)).toBe(1)
})

test('바퀴 수는 소수 1자리로 버린다', () => {
  expect(turnsOf(0)).toBe(0)
  expect(turnsOf(35.9)).toBe(0)
  expect(turnsOf(36)).toBe(0.1)
  expect(turnsOf(359)).toBe(0.9)
  expect(turnsOf(360)).toBe(1)
  expect(turnsOf(1260)).toBe(3.5)
})

test('중심 가까이는 무시 구역', () => {
  expect(deadZoneRadius(0)).toBe(DEAD_ZONE_MIN_PX)
  expect(deadZoneRadius(140)).toBe(70)
  expect(inDeadZone(100, 100, 105, 100, 12)).toBe(true)
  expect(inDeadZone(100, 100, 100, 112, 12)).toBe(false)
})

test('기록 문구', () => {
  expect(recordText({ piece, turns: 3 })).toBe('3.0바퀴')
  expect(whyText({ piece, turns: 1.5 })).toBe('1.5바퀴로 가장 적게 감음')
})
