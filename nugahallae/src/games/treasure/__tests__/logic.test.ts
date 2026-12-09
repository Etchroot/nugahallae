import { test, expect } from 'vitest'
import {
  DWELL_MS,
  FIND_RADIUS,
  LIMIT_MS,
  STAGE_H,
  STAGE_W,
  TREASURE_DIST_MAX,
  TREASURE_DIST_MIN,
  clampPoint,
  closeness,
  distance,
  isOnTreasure,
  makeRecord,
  recordText,
  ringOpacity,
  ringSize,
  toLocal,
  treasureFor,
  whyText,
} from '../logic'
import { drawPieces } from '../../../domain/pieces'

const pieces = drawPieces(2, () => 0.5)
const center = { x: STAGE_W / 2, y: STAGE_H / 2 }

test('정해진 값: 반경 28px, 0.4초 머물기, 최대 30초', () => {
  expect(FIND_RADIUS).toBe(28)
  expect(DWELL_MS).toBe(400)
  expect(LIMIT_MS).toBe(30000)
})

test('보물은 방향과 거리가 모두 달라지며 무대 안에 있다', () => {
  const seen = new Set<string>()
  const dists = new Set<number>()
  for (let k = 0; k < 100; k++) {
    // 방향과 거리를 서로 다른 값으로 뽑는다
    const seq = [k / 100, ((k * 37) % 100) / 100]
    const t = treasureFor(() => seq.shift() ?? 0)
    const d = distance(t, center)
    expect(d).toBeGreaterThanOrEqual(TREASURE_DIST_MIN - 1e-9)
    expect(d).toBeLessThanOrEqual(TREASURE_DIST_MAX + 1e-9)
    dists.add(Math.round(d))
    expect(t.x).toBeGreaterThanOrEqual(FIND_RADIUS)
    expect(t.x).toBeLessThanOrEqual(STAGE_W - FIND_RADIUS)
    expect(t.y).toBeGreaterThanOrEqual(FIND_RADIUS)
    expect(t.y).toBeLessThanOrEqual(STAGE_H - FIND_RADIUS)
    seen.add(`${Math.round(t.x)},${Math.round(t.y)}`)
  }
  expect(seen.size).toBeGreaterThan(90)
  expect(dists.size).toBeGreaterThan(30)
})

test('가까울수록 원이 커지고 진해진다', () => {
  expect(closeness(0)).toBe(1)
  expect(closeness(1000)).toBe(0)
  let prevSize = Infinity
  let prevOpacity = Infinity
  for (let d = 0; d <= 260; d += 20) {
    expect(ringSize(d)).toBeLessThan(prevSize)
    expect(ringOpacity(d)).toBeLessThan(prevOpacity)
    prevSize = ringSize(d)
    prevOpacity = ringOpacity(d)
  }
  expect(ringOpacity(0)).toBeLessThanOrEqual(1)
  expect(ringOpacity(1000)).toBeGreaterThan(0)
  // 가장 멀 때도 손가락 밖으로 보이는 크기
  expect(ringSize(1000)).toBeGreaterThanOrEqual(90)
})

test('보물 반경 안인지', () => {
  const t = { x: 100, y: 100 }
  expect(isOnTreasure({ x: 128, y: 100 }, t)).toBe(true)
  expect(isOnTreasure({ x: 129, y: 100 }, t)).toBe(false)
})

test('좌표 변환: 무대 밖은 가장자리로, 크기를 모르면 그대로', () => {
  expect(clampPoint({ x: -5, y: 999 })).toEqual({ x: 0, y: STAGE_H })
  expect(toLocal(undefined, 40, 50)).toEqual({ x: 40, y: 50 })
  expect(toLocal({ left: 10, top: 20, width: 160, height: 160 }, 90, 100)).toEqual({ x: 160, y: 160 })
})

test('기록: 0.01초 단위, 못 찾으면 30초', () => {
  const r = makeRecord(pieces[0], 3416, true)
  expect(r.ms).toBe(3420)
  expect(recordText(r)).toBe('3.42초')
  expect(whyText(r)).toBe('3.42초로 가장 오래 걸림')
  const miss = makeRecord(pieces[1], 12345, false)
  expect(miss.ms).toBe(LIMIT_MS)
  expect(recordText(miss)).toBe('30초 안에 못 찾음')
  expect(whyText(miss)).toBe('30초 안에 못 찾음')
})
