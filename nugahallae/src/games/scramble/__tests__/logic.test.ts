import { test, expect } from 'vitest'
import { LENGTHS, MAX_MS, ROUNDS, WORDS, assemble, makePuzzleSets, makePuzzles, makeRecord, recordText, scramble, whyText } from '../logic'
import { drawPieces } from '../../../domain/pieces'

const seeded = (seed: number) => {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}
const sortKey = (w: string) => Array.from(w).sort().join('')

test('낱말은 40개 이상, 3~4글자 한글, 겹치지 않는다', () => {
  expect(WORDS.length).toBeGreaterThanOrEqual(40)
  expect(new Set(WORDS).size).toBe(WORDS.length)
  for (const w of WORDS) expect(w, w).toMatch(/^[가-힣]{3,4}$/)
})

test('같은 글자들로 이루어진 낱말이 목록에 둘 있지 않다', () => {
  expect(new Set(WORDS.map(sortKey)).size).toBe(WORDS.length)
})

test('섞은 결과는 같은 글자들이고 원래 낱말과 다르다(어떤 rng에서도)', () => {
  for (const rng of [seeded(1), seeded(123), () => 0.5, () => 0, () => 0.999999]) {
    for (const w of WORDS) {
      const tiles = scramble(w, rng)
      expect(tiles.join(''), w).not.toBe(w)
      expect(sortKey(tiles.join(''))).toBe(sortKey(w))
    }
  }
})

test('문제는 4개, 서로 다른 낱말, 같은 rng면 같다', () => {
  const ps = makePuzzles(seeded(2))
  expect(ps).toHaveLength(ROUNDS)
  expect(new Set(ps.map((p) => p.word)).size).toBe(ROUNDS)
  for (const p of ps) expect(WORDS).toContain(p.word)
  expect(makePuzzles(seeded(2))).toEqual(ps)
  expect(makePuzzles(seeded(3))).not.toEqual(ps)
})

test('고른 타일 순서대로 글자를 잇는다', () => {
  expect(assemble(['고', '냉', '장'], [1, 2, 0])).toBe('냉장고')
  expect(assemble(['고', '냉', '장'], [])).toBe('')
})

test('기록: 10ms 단위, 상한, 문구', () => {
  const [p] = drawPieces(2, () => 0.5)
  expect(makeRecord(p, 15004).ms).toBe(15000)
  expect(makeRecord(p, MAX_MS + 1).ms).toBe(MAX_MS)
  expect(recordText(makeRecord(p, 15004))).toBe('15.00초')
  expect(whyText(makeRecord(p, 21500))).toBe('21.50초로 가장 느림')
})

test('10명분: 낱말이 겹치지 않고 글자 수 구성이 모두 같다', () => {
  expect(LENGTHS).toHaveLength(ROUNDS)
  for (const rng of [seeded(1), seeded(8), () => 0, () => 0.999999]) {
    const sets = makePuzzleSets(rng, 10)
    expect(sets).toHaveLength(10)
    for (const set of sets) expect(set.map((p) => Array.from(p.word).length)).toEqual([...LENGTHS])
    const words = sets.flat().map((p) => p.word)
    expect(new Set(words).size).toBe(words.length)
  }
})
