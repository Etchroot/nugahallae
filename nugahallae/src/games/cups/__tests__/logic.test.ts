import { test, expect } from 'vitest'
import { MAX_STAGE, makeStageSets, makeStages, recordText, scoreOf, slotsAfter, swapCount, swapMs, whyText } from '../logic'
import { drawPieces } from '../../../domain/pieces'

function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

test('단계마다 교환이 한 번씩 늘고 조금씩 빨라진다', () => {
  expect(swapCount(1)).toBe(3)
  expect(swapCount(8)).toBe(10)
  for (let s = 2; s <= MAX_STAGE; s++) {
    expect(swapCount(s)).toBe(swapCount(s - 1) + 1)
    expect(swapMs(s)).toBeLessThan(swapMs(s - 1))
  }
  expect(swapMs(MAX_STAGE)).toBeGreaterThanOrEqual(200)
})

test('문제는 8단계, 같은 두 자리를 연달아 바꾸지 않는다', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const stages = makeStages(seeded(seed))
    expect(stages).toHaveLength(MAX_STAGE)
    stages.forEach((st, i) => {
      expect(st.swaps).toHaveLength(swapCount(i + 1))
      expect(st.ms).toBe(swapMs(i + 1))
      expect([0, 1, 2]).toContain(st.ball)
      for (let k = 1; k < st.swaps.length; k++) expect(st.swaps[k]).not.toEqual(st.swaps[k - 1])
      for (const [a, b] of st.swaps) expect(a).not.toBe(b)
    })
  }
})

test('같은 rng면 같은 문제', () => {
  expect(makeStages(seeded(7))).toEqual(makeStages(seeded(7)))
})

test('교환을 따라가면 컵의 자리가 나온다', () => {
  const swaps = [
    [0, 1],
    [1, 2],
    [0, 2],
  ] as const
  expect(slotsAfter(swaps, 0)).toEqual([0, 1, 2])
  expect(slotsAfter(swaps, 1)).toEqual([1, 0, 2])
  expect(slotsAfter(swaps, 2)).toEqual([2, 0, 1])
  expect(slotsAfter(swaps, 3)).toEqual([0, 2, 1])
  expect(slotsAfter(swaps, 99)).toEqual([0, 2, 1])
})

test('문구', () => {
  const [p] = drawPieces(2, () => 0.5)
  expect(recordText({ piece: p, cleared: 3, pickMs: 1234 })).toBe('3단계 (1.2초)')
  expect(whyText({ piece: p, cleared: 0, pickMs: 0 })).toBe('한 번도 못 맞힘')
  expect(whyText({ piece: p, cleared: 2, pickMs: 0 })).toBe('2단계까지만 맞힘')
  // 맞힌 단계가 먼저, 같으면 빨리 고른 쪽이 앞선다. 시간이 아무리 길어도 단계 차이를 뒤집지 못한다
  const s = (cleared: number, pickMs: number) => scoreOf({ piece: p, cleared, pickMs })
  expect(s(3, 500)).toBeGreaterThan(s(3, 2000))
  expect(s(3, 999999)).toBeGreaterThan(s(2, 0))
  // 사람마다 다른 문제, 단계별 교환 횟수·속도는 같다
  let seed = 7
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296
    return seed / 4294967296
  }
  const sets = makeStageSets(3, rng)
  expect(sets).toHaveLength(3)
  expect(sets[1]).not.toEqual(sets[0])
  expect(sets[2].map((x) => [x.swaps.length, x.ms])).toEqual(sets[0].map((x) => [x.swaps.length, x.ms]))
})
