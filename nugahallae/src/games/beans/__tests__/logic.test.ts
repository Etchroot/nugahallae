import { test, expect } from 'vitest'
import { BEAN_COUNT, BOWL, LIMIT_MS, bowlSlot, homeOf, inBowl, makeRecord, recordText, scoreOf, whyText } from '../logic'
import { drawPieces } from '../../../domain/pieces'

const pieces = drawPieces(2, () => 0.5)

test('콩 12개, 10초', () => {
  expect(BEAN_COUNT).toBe(12)
  expect(LIMIT_MS).toBe(10000)
})

test('제자리는 모두 접시(왼쪽 절반) 안이고 서로 겹치지 않으며 그릇 밖이다', () => {
  const homes = Array.from({ length: BEAN_COUNT }, (_, i) => homeOf(i))
  for (const h of homes) {
    expect(h.x).toBeGreaterThan(0.04)
    expect(h.x).toBeLessThan(0.46)
    expect(h.y).toBeGreaterThan(0.05)
    expect(h.y).toBeLessThan(0.95)
    expect(inBowl(h)).toBe(false)
  }
  expect(new Set(homes.map((h) => `${h.x.toFixed(3)},${h.y.toFixed(3)}`)).size).toBe(BEAN_COUNT)
})

test('그릇 판정: 타원 안쪽만', () => {
  expect(inBowl({ x: BOWL.cx, y: BOWL.cy })).toBe(true)
  expect(inBowl({ x: BOWL.cx + BOWL.rx - 0.01, y: BOWL.cy })).toBe(true)
  expect(inBowl({ x: BOWL.cx + BOWL.rx + 0.01, y: BOWL.cy })).toBe(false)
  expect(inBowl({ x: BOWL.cx, y: BOWL.cy - BOWL.ry - 0.01 })).toBe(false)
  // 모서리(타원 밖)
  expect(inBowl({ x: BOWL.cx + BOWL.rx * 0.9, y: BOWL.cy + BOWL.ry * 0.9 })).toBe(false)
})

test('담긴 콩 자리는 모두 그릇 안', () => {
  for (let n = 0; n < BEAN_COUNT; n++) expect(inBowl(bowlSlot(n))).toBe(true)
})

test('기록: 개수가 먼저, 12개면 시간으로 가른다', () => {
  const a = makeRecord(pieces[0], 7, 4000)
  expect(a).toEqual({ piece: pieces[0], count: 7, ms: LIMIT_MS })
  expect(recordText(a)).toBe('7개')
  expect(whyText(a)).toBe('7개로 가장 적게 담음')
  const fast = makeRecord(pieces[0], 12, 6500)
  const slow = makeRecord(pieces[1], 12, 9100)
  expect(recordText(fast)).toBe('12개 (6.50초)')
  expect(whyText(slow)).toBe('12개를 9.10초에 담아 가장 느림')
  expect(scoreOf(a)).toBeLessThan(scoreOf(slow))
  expect(scoreOf(slow)).toBeLessThan(scoreOf(fast))
  expect(scoreOf(makeRecord(pieces[0], 11, 0))).toBeLessThan(scoreOf(slow))
})
