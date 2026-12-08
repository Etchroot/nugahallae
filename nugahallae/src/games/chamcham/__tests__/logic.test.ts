import { test, expect } from 'vitest'
import { PIECES } from '../../../domain/pieces'
import { MAX_DODGES, judge, phoneDir, recordText, whyText } from '../logic'

test('폰의 방향은 rng 0.5 미만이면 왼쪽', () => {
  expect(phoneDir(() => 0.49)).toBe('left')
  expect(phoneDir(() => 0.5)).toBe('right')
})

test('다른 쪽이면 피한 횟수가 하나 늘고 계속한다', () => {
  expect(judge(0, 'left', 'right')).toEqual({ dodges: 1, caught: false, over: false })
  expect(judge(4, 'right', 'left')).toEqual({ dodges: 5, caught: false, over: false })
})

test('같은 쪽이면 횟수는 그대로이고 끝난다', () => {
  expect(judge(3, 'left', 'left')).toEqual({ dodges: 3, caught: true, over: true })
  expect(judge(0, 'right', 'right')).toEqual({ dodges: 0, caught: true, over: true })
})

test('열 번을 채우면 걸리지 않아도 끝난다', () => {
  expect(judge(MAX_DODGES - 1, 'left', 'right')).toEqual({ dodges: MAX_DODGES, caught: false, over: true })
})

test('기록 문구', () => {
  expect(recordText({ piece: PIECES[0], dodges: 3 })).toBe('3번 피함')
  expect(whyText({ piece: PIECES[0], dodges: 3 })).toBe('3번만 피함')
  expect(whyText({ piece: PIECES[0], dodges: 0 })).toBe('한 번도 못 피함')
})
