import { test, expect } from 'vitest'
import { MAX_LAPS, MAX_MARKS, TOPICS, applyVerdict, isOut, lapOf, limitFor, pickByMarks, shuffle, topicText } from '../logic'

test('주제는 80개 이상이고 겹치지 않는다', () => {
  expect(TOPICS.length).toBeGreaterThanOrEqual(80)
  expect(new Set(TOPICS).size).toBe(TOPICS.length)
  expect(topicText('노란색 과일')).toBe('노란색 과일 세 가지')
})

test('제한 시간: 세 바퀴째부터 4초, 다섯 바퀴째부터 3초', () => {
  expect([0, 1, 2, 3, 4, 5, 30].map(limitFor)).toEqual([5000, 5000, 4000, 4000, 3000, 3000, 3000])
  expect(lapOf(5, 3)).toBe(1)
  expect(lapOf(6, 3)).toBe(2)
})

test('실패하면 그 사람 표시만 하나 늘고 원본은 바뀌지 않는다', () => {
  const marks = [0, 1, 0]
  expect(applyVerdict(marks, 1, true)).toEqual([0, 1, 0])
  expect(applyVerdict(marks, 0, false)).toEqual([1, 1, 0])
  expect(marks).toEqual([0, 1, 0])
})

test('표시 2개면 벌칙 대상', () => {
  expect(MAX_MARKS).toBe(2)
  expect(isOut([1, 2, 0], 0)).toBe(false)
  expect(isOut([1, 2, 0], 1)).toBe(true)
})

test('shuffle은 낱말을 잃지 않는다', () => {
  expect([...shuffle(TOPICS, () => 0.3)].sort()).toEqual([...TOPICS].sort())
  expect([...shuffle(TOPICS, () => 0.999999)].sort()).toEqual([...TOPICS].sort())
})

test('바퀴 상한: 10명이어도 주제가 되풀이되지 않고, 끝나면 실패가 많은 사람', () => {
  expect(MAX_LAPS * 10).toBeLessThanOrEqual(TOPICS.length)
  expect(pickByMarks([0, 1, 0], () => 0.9)).toEqual({ idx: 1, tie: false })
  expect(pickByMarks([1, 0, 1], () => 0)).toEqual({ idx: 0, tie: true })
  expect(pickByMarks([1, 0, 1], () => 0.99)).toEqual({ idx: 2, tie: true })
  expect(pickByMarks([0, 0], () => 1)).toEqual({ idx: 1, tie: true })
})
