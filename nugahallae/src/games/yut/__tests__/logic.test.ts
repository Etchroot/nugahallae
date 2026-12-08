import { test, expect } from 'vitest'
import { PIECES } from '../../../domain/pieces'
import { THROWS, makeRecord, recordText, resultOf, throwYut, whyText } from '../logic'

const seq = (values: number[]) => {
  let i = 0
  return () => values[i++ % values.length]
}

test('뒤집힌 개수에 따라 도·개·걸·윷·모와 점수가 정해진다', () => {
  expect(resultOf([true, false, false, false])).toEqual({ name: '도', score: 1 })
  expect(resultOf([true, true, false, false])).toEqual({ name: '개', score: 2 })
  expect(resultOf([true, true, true, false])).toEqual({ name: '걸', score: 3 })
  expect(resultOf([true, true, true, true])).toEqual({ name: '윷', score: 4 })
  expect(resultOf([false, false, false, false])).toEqual({ name: '모', score: 5 })
})

test('윷가락 4개가 각각 rng 0.5 미만이면 뒤집힌다', () => {
  const t = throwYut(seq([0.1, 0.9, 0.49, 0.5]))
  expect(t.sticks).toEqual([true, false, true, false])
  expect(t.name).toBe('개')
  expect(t.score).toBe(2)
})

test('고르게 뽑으면 다섯 가지가 모두 나온다', () => {
  let s = 7
  const rng = () => {
    s = (s * 16807) % 2147483647
    return s / 2147483647
  }
  const names = new Set<string>()
  for (let i = 0; i < 400; i++) names.add(throwYut(rng).name)
  expect([...names].sort()).toEqual(['개', '걸', '도', '모', '윷'])
})

test('기록은 세 번의 합', () => {
  const throws = [throwYut(() => 0.9), throwYut(() => 0.1), throwYut(seq([0.1, 0.9, 0.9, 0.9]))]
  expect(throws).toHaveLength(THROWS)
  const rec = makeRecord(PIECES[0], throws)
  expect(rec.total).toBe(5 + 4 + 1)
  expect(recordText(rec)).toBe('모·윷·도 10점')
  expect(whyText(rec)).toBe('합 10점으로 가장 낮음')
})
