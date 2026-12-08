import { test, expect } from 'vitest'
import {
  MAX_MS,
  QUESTIONS,
  RED_COUNT,
  expectedDir,
  keyDir,
  makeQuestions,
  makeRecord,
  makeTimeoutRecord,
  opposite,
  recordText,
  swipeDir,
  whyText,
} from '../logic'
import { drawPieces } from '../../../domain/pieces'

function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}
const [piece] = drawPieces(2, () => 0.5)

test('12문제, 빨간 문제는 4개, 같은 rng면 같은 문제', () => {
  for (const seed of [1, 5, 42]) {
    const qs = makeQuestions(seeded(seed))
    expect(qs).toHaveLength(QUESTIONS)
    expect(qs.filter((q) => q.red)).toHaveLength(RED_COUNT)
    expect(makeQuestions(seeded(seed))).toEqual(qs)
    for (let i = 1; i < qs.length; i++) {
      expect(qs[i].dir === qs[i - 1].dir && qs[i].red === qs[i - 1].red).toBe(false)
    }
  }
})

test('rng가 끝값이어도 문제를 만든다', () => {
  expect(makeQuestions(() => 0)).toHaveLength(QUESTIONS)
  expect(makeQuestions(() => 0.999999)).toHaveLength(QUESTIONS)
})

test('파란 화살표는 그대로, 빨간 화살표는 반대로', () => {
  expect(expectedDir({ dir: 'up', red: false })).toBe('up')
  expect(expectedDir({ dir: 'up', red: true })).toBe('down')
  expect(expectedDir({ dir: 'left', red: true })).toBe('right')
  expect(opposite('right')).toBe('left')
})

test('밀기 판정: 30px 이상, 더 크게 움직인 축', () => {
  expect(swipeDir(29, 0)).toBeNull()
  expect(swipeDir(20, -29)).toBeNull()
  expect(swipeDir(30, 0)).toBe('right')
  expect(swipeDir(-80, 30)).toBe('left')
  expect(swipeDir(10, 45)).toBe('down')
  expect(swipeDir(-20, -60)).toBe('up')
})

test('방향키', () => {
  expect(keyDir('ArrowUp')).toBe('up')
  expect(keyDir('ArrowLeft')).toBe('left')
  expect(keyDir('a')).toBeNull()
})

test('기록: 틀릴 때마다 1초, 시간 초과는 남은 문제마다 1초', () => {
  expect(makeRecord(piece, 8340, 0).ms).toBe(8340)
  expect(makeRecord(piece, 8340, 2).ms).toBe(10340)
  expect(recordText(makeRecord(piece, 8340, 0))).toBe('8.34초')
  expect(recordText(makeRecord(piece, 8340, 2))).toBe('10.34초 (실수 2번)')
  const late = makeTimeoutRecord(piece, 1, 3)
  expect(late.ms).toBe(MAX_MS + 4000)
  expect(recordText(late)).toBe('34.00초 (시간 초과)')
  expect(whyText(makeRecord(piece, 8340, 2))).toBe('10.34초로 가장 느림')
})
