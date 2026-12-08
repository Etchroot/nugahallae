import { test, expect } from 'vitest'
import { drawPieces } from '../../../domain/pieces'
import { WORDS, recordText, shuffle, whyText, wordAt } from '../logic'

test('제시어는 100개 이상이고 겹치지 않는다', () => {
  expect(WORDS.length).toBeGreaterThanOrEqual(100)
  expect(new Set(WORDS).size).toBe(WORDS.length)
  for (const w of WORDS) expect(w.length).toBeLessThanOrEqual(8)
})

test('shuffle은 같은 낱말들을 순서만 바꿔 돌려주고 원본은 그대로', () => {
  let seed = 7
  const rng = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const before = [...WORDS]
  const out = shuffle(WORDS, rng)
  expect(WORDS).toEqual(before)
  expect([...out].sort()).toEqual([...WORDS].sort())
  expect(out).not.toEqual(WORDS)
})

test('shuffle은 rng가 1에 가까워도 범위를 벗어나지 않는다', () => {
  const out = shuffle(['a', 'b', 'c'], () => 0.999999)
  expect([...out].sort()).toEqual(['a', 'b', 'c'])
})

test('wordAt은 목록을 다 쓰면 처음으로 돌아간다', () => {
  const deck = ['a', 'b', 'c']
  expect(wordAt(deck, 0)).toBe('a')
  expect(wordAt(deck, 2)).toBe('c')
  expect(wordAt(deck, 3)).toBe('a')
})

test('기록 문구', () => {
  const [piece] = drawPieces(2, () => 0.5)
  expect(recordText({ piece, score: 4 })).toBe('4개')
  expect(whyText({ piece, score: 0 })).toBe('0개로 가장 적게 맞힘')
})
