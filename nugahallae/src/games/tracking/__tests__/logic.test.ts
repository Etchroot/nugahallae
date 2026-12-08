import { test, expect } from 'vitest'
import {
  DURATION_MS,
  EMPTY_TALLY,
  STAGE_H,
  STAGE_W,
  TARGET_R,
  TARGET_SIZE,
  accumulate,
  isInside,
  isOver,
  makePath,
  makeRecord,
  percentOf,
  recordText,
  targetAt,
  toLocal,
  whyText,
} from '../logic'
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

test('표적은 지름 64px, 한 판은 10초', () => {
  expect(TARGET_SIZE).toBe(64)
  expect(DURATION_MS).toBe(10000)
})

test('표적은 늘 무대 안에 있고, 부드럽게(한 프레임에 조금씩) 움직인다', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const path = makePath(seeded(seed))
    let prev = targetAt(path, 0)
    let travelled = 0
    for (let t = 16; t <= DURATION_MS; t += 16) {
      const p = targetAt(path, t)
      expect(p.x).toBeGreaterThanOrEqual(TARGET_R)
      expect(p.x).toBeLessThanOrEqual(STAGE_W - TARGET_R)
      expect(p.y).toBeGreaterThanOrEqual(TARGET_R)
      expect(p.y).toBeLessThanOrEqual(STAGE_H - TARGET_R)
      const step = Math.hypot(p.x - prev.x, p.y - prev.y)
      expect(step).toBeLessThan(8)
      travelled += step
      prev = p
    }
    // 가만히 있지 않는다
    expect(travelled).toBeGreaterThan(600)
  }
})

test('같은 경로는 같은 시각에 같은 자리', () => {
  const a = makePath(() => 0.5)
  const b = makePath(() => 0.5)
  expect(targetAt(a, 4321)).toEqual(targetAt(b, 4321))
})

test('표적 안인지: 반지름 32px, 손을 뗐으면 밖', () => {
  const target = { x: 100, y: 100 }
  expect(isInside({ x: 132, y: 100 }, target)).toBe(true)
  expect(isInside({ x: 133, y: 100 }, target)).toBe(false)
  expect(isInside(null, target)).toBe(false)
})

test('경과 시간을 누적하고 10초를 넘는 부분은 버린다', () => {
  let tally = EMPTY_TALLY
  tally = accumulate(tally, 4000, true)
  tally = accumulate(tally, 2000, false)
  expect(tally).toEqual({ total: 6000, inside: 4000 })
  expect(isOver(tally)).toBe(false)
  expect(percentOf(tally)).toBe(66.7)
  tally = accumulate(tally, 9000, true)
  expect(tally).toEqual({ total: 10000, inside: 8000 })
  expect(isOver(tally)).toBe(true)
  expect(percentOf(tally)).toBe(80)
  expect(accumulate(tally, 500, true)).toEqual(tally)
  expect(accumulate(EMPTY_TALLY, -5, true)).toEqual(EMPTY_TALLY)
  expect(percentOf(EMPTY_TALLY)).toBe(0)
})

test('프레임 간격이 달라도 비율은 같다', () => {
  const run = (dt: number) => {
    let tally = EMPTY_TALLY
    for (let t = 0; t < DURATION_MS; t += dt) tally = accumulate(tally, dt, t < 2500)
    return percentOf(tally)
  }
  expect(run(10)).toBe(25)
  expect(run(50)).toBe(25)
})

test('좌표 변환과 기록 문구', () => {
  expect(toLocal(undefined, 40, 50)).toEqual({ x: 40, y: 50 })
  expect(toLocal({ left: 10, top: 20, width: 160, height: 160 }, 90, 100)).toEqual({ x: 160, y: 160 })
  const r = makeRecord(pieces[0], { total: 10000, inside: 3105 })
  expect(r.pct).toBe(31.1)
  expect(recordText(r)).toBe('31.1%')
  expect(whyText(r)).toBe('표적 위 시간 31.1%')
})
