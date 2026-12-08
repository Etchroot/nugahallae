import { test, expect } from 'vitest'
import { DIFFS, ROUNDS, colorOf, makeRecord, makeRounds, recordText, sizeOf, whyText } from '../logic'
import { drawPieces } from '../../../domain/pieces'

const seeded = (s: number) => () => {
  s = (s * 1664525 + 1013904223) % 4294967296
  return s / 4294967296
}
const piece = drawPieces(2, () => 0.5)[0]

test('격자는 3×3 → 4×4 → 5×5로 커진다', () => {
  expect(Array.from({ length: ROUNDS }, (_, k) => sizeOf(k))).toEqual([3, 3, 3, 4, 4, 4, 5, 5])
})

test('여덟 문제: 밝기 차이가 단계마다 줄고, 다른 칸은 격자 안에 있다', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const rounds = makeRounds(seeded(seed))
    expect(rounds).toHaveLength(ROUNDS)
    const diffs = rounds.map((r) => Math.abs(r.oddLight - r.light))
    expect(diffs).toEqual([...DIFFS])
    for (let k = 1; k < diffs.length; k++) expect(diffs[k]).toBeLessThan(diffs[k - 1])
    rounds.forEach((r, k) => {
      expect(r.size).toBe(sizeOf(k))
      expect(r.oddIndex).toBeGreaterThanOrEqual(0)
      expect(r.oddIndex).toBeLessThan(r.size * r.size)
      expect(r.oddLight).toBeGreaterThan(20)
      expect(r.oddLight).toBeLessThan(85)
    })
  }
  expect(makeRounds(seeded(3))).toEqual(makeRounds(seeded(3)))
  expect(makeRounds(() => 1)[7].oddIndex).toBe(24)
})

test('색은 색상·채도가 같고 밝기만 다르다', () => {
  const r = makeRounds(seeded(5))[0]
  const other = (r.oddIndex + 1) % 9
  const parse = (c: string) => c.match(/^hsl\((\d+), (\d+)%, (\d+)%\)$/)!.slice(1).map(Number)
  const [h1, s1, l1] = parse(colorOf(r, other))
  const [h2, s2, l2] = parse(colorOf(r, r.oddIndex))
  expect(h1).toBe(h2)
  expect(s1).toBe(s2)
  expect(Math.abs(l1 - l2)).toBe(DIFFS[0])
})

test('기록과 문구', () => {
  expect(recordText(makeRecord(piece, 8004, 0))).toBe('8.00초')
  expect(recordText(makeRecord(piece, 11000, 3))).toBe('11.00초 (틀림 3)')
  expect(whyText(makeRecord(piece, 11000, 3))).toBe('11.00초, 가장 오래 걸림')
})
