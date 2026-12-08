import { test, expect } from 'vitest'
import { CELLS, DIFFS, MAX_MS, PAIRS, makeBoard, makeRecord, recordText, whyText } from '../logic'
import { drawPieces } from '../../../domain/pieces'

const seeded = (seed: number) => {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

test('그림 짝은 판을 채울 만큼 있고, 같은 그림이 두 번 쓰이지 않는다', () => {
  expect(PAIRS.length).toBeGreaterThanOrEqual(CELLS)
  const all = PAIRS.flat()
  expect(new Set(all).size).toBe(all.length)
  for (const [a, b] of PAIRS) expect(a).not.toBe(b)
})

test('두 판은 16칸이고 정확히 세 칸만 다르다(다른 칸은 같은 짝의 그림)', () => {
  for (const rng of [seeded(1), seeded(2), seeded(99), () => 0.5, () => 0, () => 0.999999]) {
    const b = makeBoard(rng)
    expect(b.top).toHaveLength(CELLS)
    expect(b.bottom).toHaveLength(CELLS)
    expect(b.diffs).toHaveLength(DIFFS)
    expect(new Set(b.diffs).size).toBe(DIFFS)
    expect([...b.diffs].sort((x, y) => x - y)).toEqual(b.diffs)
    const differing = b.top.map((e, i) => (e !== b.bottom[i] ? i : -1)).filter((i) => i >= 0)
    expect(differing).toEqual(b.diffs)
    for (const i of b.diffs) {
      const pair = PAIRS.find((p) => p.includes(b.top[i]))!
      expect(pair.includes(b.bottom[i])).toBe(true)
    }
    // 한 판 안에서 같은 그림이 겹치지 않는다
    expect(new Set(b.top).size).toBe(CELLS)
    expect(new Set(b.bottom).size).toBe(CELLS)
  }
})

test('같은 rng면 같은 판', () => {
  expect(makeBoard(seeded(8))).toEqual(makeBoard(seeded(8)))
  expect(makeBoard(seeded(8))).not.toEqual(makeBoard(seeded(9)))
})

test('기록: 10ms 단위, 상한 40초, 문구', () => {
  const [p] = drawPieces(2, () => 0.5)
  expect(MAX_MS).toBe(40000)
  expect(makeRecord(p, 12345).ms).toBe(12350)
  expect(makeRecord(p, 99999).ms).toBe(MAX_MS)
  expect(recordText(makeRecord(p, 12345))).toBe('12.35초')
  expect(whyText(makeRecord(p, 20000))).toBe('20.00초로 가장 느림')
})
