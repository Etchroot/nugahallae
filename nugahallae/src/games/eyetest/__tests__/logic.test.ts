import { test, expect } from 'vitest'
import { DIRS, MAX_STAGE, SHRINK, START_PX, gapRotation, pickDir, recordText, sizeAt, whyText } from '../logic'
import { drawPieces } from '../../../domain/pieces'

test('고리는 120px에서 시작해 단계마다 0.79배, 마지막도 8px 이상', () => {
  expect(START_PX).toBe(120)
  expect(SHRINK).toBe(0.79)
  expect(MAX_STAGE).toBe(12)
  expect(sizeAt(0)).toBe(120)
  expect(sizeAt(1)).toBe(94.8)
  expect(sizeAt(2)).toBe(74.9)
  for (let s = 1; s < MAX_STAGE; s++) expect(sizeAt(s)).toBeLessThan(sizeAt(s - 1))
  expect(sizeAt(MAX_STAGE - 1)).toBeGreaterThanOrEqual(8)
})

test('방향은 rng로 뽑고 직전 방향은 피한다', () => {
  expect(pickDir(() => 0)).toBe('up')
  expect(pickDir(() => 0.999)).toBe('right')
  expect(pickDir(() => 1)).toBe('right')
  for (const prev of DIRS) {
    for (const r of [0, 0.2, 0.4, 0.6, 0.8, 0.99]) {
      const d = pickDir(() => r, prev)
      expect(d).not.toBe(prev)
      expect(DIRS).toContain(d)
    }
  }
})

test('틈의 가운데가 고른 방향을 향한다', () => {
  // 틈은 원둘레의 끝 20(반지름 40) → 각도 약 28.6도, 절반은 약 14.3도
  expect(gapRotation('right')).toBeCloseTo(14.32, 1)
  expect(gapRotation('down') - gapRotation('right')).toBeCloseTo(90, 10)
  expect(gapRotation('left') - gapRotation('right')).toBeCloseTo(180, 10)
  expect(gapRotation('up') - gapRotation('right')).toBeCloseTo(270, 10)
})

test('문구', () => {
  const [p] = drawPieces(2, () => 0.5)
  expect(recordText({ piece: p, passed: 5 })).toBe('5단계')
  expect(whyText({ piece: p, passed: 0 })).toBe('첫 단계에서 멈춤')
  expect(whyText({ piece: p, passed: 4 })).toBe('4단계까지만 통과')
})
