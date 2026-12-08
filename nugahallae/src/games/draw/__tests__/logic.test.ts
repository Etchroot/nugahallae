import { test, expect } from 'vitest'
import { drawPieces } from '../../../domain/pieces'
import { MAX_MS, VIEW_H, VIEW_W, WORDS, clampMs, isTimeout, pickWords, recordText, toView, whyText } from '../logic'

const [piece] = drawPieces(2, () => 0.5)

test('제시어는 80개 이상이고 겹치지 않는다', () => {
  expect(WORDS.length).toBeGreaterThanOrEqual(80)
  expect(new Set(WORDS).size).toBe(WORDS.length)
})

test('pickWords는 사람 수만큼 서로 다른 제시어를 준다', () => {
  for (const r of [0, 0.37, 0.999999]) {
    const out = pickWords(10, () => r)
    expect(out).toHaveLength(10)
    expect(new Set(out).size).toBe(10)
    for (const w of out) expect(WORDS).toContain(w)
  }
})

test('기록은 0초에서 60초 사이로 자른다', () => {
  expect(clampMs(-5)).toBe(0)
  expect(clampMs(12345)).toBe(12345)
  expect(clampMs(99999)).toBe(MAX_MS)
})

test('기록 문구', () => {
  expect(recordText({ piece, ms: 12340 })).toBe('12.3초')
  expect(recordText({ piece, ms: MAX_MS })).toBe('60.0초 (시간 초과)')
  expect(isTimeout({ piece, ms: 59999 })).toBe(false)
  expect(whyText({ piece, ms: 31500 })).toBe('31.5초로 가장 오래 걸림')
})

test('화면 좌표를 그림판 좌표로 바꾸고 밖은 가장자리로 붙인다', () => {
  const rect = { left: 20, top: 100, width: 200, height: 150 }
  expect(toView(20, 100, rect)).toEqual({ x: 0, y: 0 })
  expect(toView(120, 175, rect)).toEqual({ x: VIEW_W / 2, y: VIEW_H / 2 })
  expect(toView(999, -50, rect)).toEqual({ x: VIEW_W, y: 0 })
  expect(toView(50, 50, { left: 0, top: 0, width: 0, height: 0 })).toEqual({ x: 0, y: 0 })
})
