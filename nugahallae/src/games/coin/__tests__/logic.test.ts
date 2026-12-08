import { test, expect } from 'vitest'
import { MAX_ROUNDS, applyFlip, currentPlayer, flipCoin, initCoin } from '../logic'
import type { CoinState, Face } from '../logic'

const play = (s: CoinState, faces: Face[], rng = () => 0) => faces.reduce((acc, f) => applyFlip(acc, f, rng), s)

test('rng 0.5 미만이면 앞면', () => {
  expect(flipCoin(() => 0.49)).toBe('front')
  expect(flipCoin(() => 0.5)).toBe('back')
})

test('바퀴 중간에는 차례만 넘어간다', () => {
  const s = applyFlip(initCoin(3), 'back', () => 0)
  expect(currentPlayer(s)).toBe(1)
  expect(s.faces).toEqual({ 0: 'back' })
  expect(s.alive).toEqual([0, 1, 2])
  expect(s.roundEnd).toBeNull()
})

test('한 바퀴가 끝나면 뒷면이 나온 사람만 남는다', () => {
  const s = play(initCoin(4), ['back', 'front', 'back', 'front'])
  expect(s.alive).toEqual([0, 2])
  expect(s.pos).toBe(0)
  expect(s.faces).toEqual({})
  expect(s.roundEnd).toBe('narrow')
  expect(s.loser).toBeNull()
})

test('모두 앞면이면 그대로 다시 던진다', () => {
  const s = play(initCoin(3), ['front', 'front', 'front'])
  expect(s.alive).toEqual([0, 1, 2])
  expect(s.roundEnd).toBe('again')
  expect(s.loser).toBeNull()
})

test('뒷면이 한 명이면 그 사람이 벌칙', () => {
  const s = play(initCoin(3), ['front', 'back', 'front'])
  expect(s.loser).toBe(1)
  expect(applyFlip(s, 'back', () => 0)).toBe(s)
})

test('여러 바퀴에 걸쳐 좁혀진다', () => {
  let s = play(initCoin(4), ['back', 'back', 'back', 'front'])
  expect(s.alive).toEqual([0, 1, 2])
  s = play(s, ['front', 'back', 'back'])
  expect(s.alive).toEqual([1, 2])
  s = play(s, ['back', 'front'])
  expect(s.loser).toBe(1)
})

test('정해진 바퀴 수를 넘기면 남은 사람 중에서 정해져 반드시 끝난다', () => {
  let s = initCoin(2)
  for (let r = 0; r < MAX_ROUNDS; r++) {
    expect(s.loser).toBeNull()
    s = play(s, ['back', 'back'], () => 0.99)
  }
  expect(s.round).toBe(MAX_ROUNDS)
  expect(s.loser).toBe(1)
})
