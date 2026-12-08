import { test, expect } from 'vitest'
import {
  DEAD_ZONE_MIN_PX,
  addTurn,
  angleOf,
  deadZoneRadius,
  inDeadZone,
  normDelta,
  recordText,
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

test('누적은 방향과 상관없이 절댓값으로 쌓인다', () => {
  expect(addTurn(0, 0, 30)).toBe(30)
  expect(addTurn(30, 30, 0)).toBe(60)
  // ±180도 경계를 넘어도 작은 각도로 센다
  expect(addTurn(0, 170, -170)).toBeCloseTo(20, 10)
  expect(addTurn(0, -170, 170)).toBeCloseTo(20, 10)
  expect(addTurn(100, 45, 45)).toBe(100)
})

test('한 바퀴를 30도씩 돌면 360도가 쌓인다', () => {
  let total = 0
  let prev = angleOf(0, 0, 100, 0)
  for (let k = 1; k <= 12; k++) {
    const rad = (k * 30 * Math.PI) / 180
    const a = angleOf(0, 0, 100 * Math.cos(rad), 100 * Math.sin(rad))
    total = addTurn(total, prev, a)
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
  expect(deadZoneRadius(140)).toBe(35)
  expect(inDeadZone(100, 100, 105, 100, 12)).toBe(true)
  expect(inDeadZone(100, 100, 100, 112, 12)).toBe(false)
})

test('기록 문구', () => {
  expect(recordText({ piece, turns: 3 })).toBe('3.0바퀴')
  expect(whyText({ piece, turns: 1.5 })).toBe('1.5바퀴로 가장 적게 감음')
})
