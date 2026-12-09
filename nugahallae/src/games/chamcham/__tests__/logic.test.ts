import { test, expect } from 'vitest'
import { PIECES } from '../../../domain/pieces'
import { MAX_CAUGHT, MAX_DODGES, judge, phoneDir, recordText, whyText } from '../logic'

test('폰의 방향은 rng 0.5 미만이면 왼쪽', () => {
  expect(phoneDir(() => 0.49)).toBe('left')
  expect(phoneDir(() => 0.5)).toBe('right')
})

test('다른 쪽이면 피한 횟수가 하나 늘고 계속한다', () => {
  expect(judge(0, 0, 'left', 'right')).toEqual({ dodges: 1, misses: 0, caught: false, over: false })
  expect(judge(4, 2, 'right', 'left')).toEqual({ dodges: 5, misses: 2, caught: false, over: false })
})

test('같은 쪽이면 걸린 횟수가 늘고, 세 번째에 끝난다', () => {
  expect(judge(3, 0, 'left', 'left')).toEqual({ dodges: 3, misses: 1, caught: true, over: false })
  expect(judge(3, 1, 'left', 'left')).toEqual({ dodges: 3, misses: 2, caught: true, over: false })
  expect(judge(0, MAX_CAUGHT - 1, 'right', 'right')).toEqual({ dodges: 0, misses: MAX_CAUGHT, caught: true, over: true })
})

test('열 번을 채우면 걸리지 않아도 끝난다', () => {
  expect(judge(MAX_DODGES - 1, 1, 'left', 'right')).toEqual({ dodges: MAX_DODGES, misses: 1, caught: false, over: true })
})

test('기록 문구', () => {
  expect(recordText({ piece: PIECES[0], dodges: 3 })).toBe('3번 피함')
  expect(whyText({ piece: PIECES[0], dodges: 3 })).toBe('3번만 피함')
  expect(whyText({ piece: PIECES[0], dodges: 0 })).toBe('한 번도 못 피함')
})
