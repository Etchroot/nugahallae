import { test, expect } from 'vitest'
import {
  LAP_MS,
  WALK_MAX_MS,
  WALK_MIN_MS,
  judgePress,
  limitFor,
  pickTarget,
  planRound,
  planWalk,
  runnerAngle,
  seatAngle,
  walkMs,
} from '../logic'

const TAU = Math.PI * 2
/** 두 방향이 같은지(바퀴 수는 무시) */
const sameDir = (a: number, b: number) => {
  const d = (((a - b) % TAU) + TAU) % TAU
  return Math.min(d, TAU - d) < 1e-9
}

test('제한 시간은 1.6초에서 판마다 0.15초씩 줄어 0.45초에서 멈춘다', () => {
  expect(limitFor(0)).toBe(1600)
  expect(limitFor(1)).toBe(1450)
  expect(limitFor(5)).toBe(850)
  expect(limitFor(6)).toBe(700)
  expect(limitFor(7)).toBe(550)
  expect(limitFor(8)).toBe(450)
  expect(limitFor(50)).toBe(450)
})

test('도는 시간은 1.5~4초', () => {
  expect(walkMs(() => 0)).toBe(WALK_MIN_MS)
  expect(walkMs(() => 0.5)).toBe(2750)
  expect(walkMs(() => 0.999999)).toBeLessThanOrEqual(WALK_MAX_MS)
})

test('수건 받을 사람은 범위 안에서 고른다', () => {
  expect(pickTarget(5, () => 0)).toBe(0)
  expect(pickTarget(5, () => 0.5)).toBe(2)
  expect(pickTarget(5, () => 0.999999)).toBe(4)
})

test('자리는 0번이 맨 위, 같은 간격으로 놓인다', () => {
  expect(seatAngle(0, 4)).toBeCloseTo(-Math.PI / 2)
  expect(seatAngle(1, 4)).toBeCloseTo(0)
  expect(seatAngle(2, 4)).toBeCloseTo(Math.PI / 2)
})

test('planWalk: 언제나 받을 사람 뒤에서 멈추고 너무 짧게 돌지 않는다', () => {
  for (const players of [3, 5, 8]) {
    for (let from = 0; from < players; from++) {
      for (let target = 0; target < players; target++) {
        for (const ms of [WALK_MIN_MS, 2600, WALK_MAX_MS]) {
          const start = seatAngle(from, players)
          const total = planWalk(start, target, players, ms)
          expect(total).toBeGreaterThanOrEqual(TAU / 4 - 1e-9)
          expect(sameDir(start + total, seatAngle(target, players))).toBe(true)
          // 빠르기는 기준에서 한 바퀴 이상 벗어나지 않는다
          expect(Math.abs(total - (ms / LAP_MS) * TAU)).toBeLessThanOrEqual(TAU + 1e-9)
        }
      }
    }
  }
})

test('planRound는 받을 사람, 도는 시간 순서로 rng를 쓴다', () => {
  const seq = [0.5, 0]
  const r = planRound(4, seatAngle(0, 4), () => seq.shift() ?? 0)
  expect(r.target).toBe(2)
  expect(r.walk).toBe(WALK_MIN_MS)
  expect(sameDir(r.from + r.total, seatAngle(2, 4))).toBe(true)
})

test('runnerAngle은 시간에 비례해 움직이고 끝에서 멈춘다', () => {
  const r = { target: 1, walk: 2000, from: 1, total: 4 }
  expect(runnerAngle(r, 0)).toBe(1)
  expect(runnerAngle(r, 1000)).toBe(3)
  expect(runnerAngle(r, 2000)).toBe(5)
  expect(runnerAngle(r, 9000)).toBe(5)
  expect(runnerAngle(r, -10)).toBe(1)
})

test('수건이 놓인 사람만 통과, 그 밖에는 반칙', () => {
  expect(judgePress(2, true, 2)).toBe('pass')
  expect(judgePress(1, true, 2)).toBe('foul')
  expect(judgePress(2, false, 2)).toBe('foul')
})
