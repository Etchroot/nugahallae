import { expect, test } from 'vitest'
import { FRUITS, MATCH_MAX, MATCH_MIN, firstMatchFlip, judgeSnap, nextPair } from '../logic'
import type { Pair } from '../logic'

/** 정해진 값을 차례로 돌려주는 rng */
const seq = (values: number[]) => {
  let i = 0
  return () => values[i++ % values.length]
}

test('그림은 5종', () => {
  expect(new Set(FRUITS).size).toBe(5)
})

test('같은 그림은 3~8번째 바뀜에 처음 나온다', () => {
  expect(firstMatchFlip(() => 0)).toBe(MATCH_MIN)
  expect(firstMatchFlip(() => 0.9999)).toBe(MATCH_MAX)
  expect(firstMatchFlip(() => 0.5)).toBe(6)
})

test('match가 아니면 두 장은 항상 다르고, match면 항상 같다', () => {
  const rng = seq([0, 0.13, 0.27, 0.41, 0.58, 0.66, 0.79, 0.93, 0.9999])
  let prev: Pair | null = null
  for (let i = 0; i < 200; i++) {
    const p = nextPair(rng, prev, false)
    expect(p[0]).not.toBe(p[1])
    if (prev) expect(p[0] === prev[0] && p[1] === prev[1]).toBe(false)
    for (const v of p) {
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThan(FRUITS.length)
    }
    prev = p
  }
  for (let i = 0; i < 50; i++) {
    const p = nextPair(rng, prev, true)
    expect(p[0]).toBe(p[1])
  }
})

test('모두 쳤으면 가장 늦게 친 사람', () => {
  const hits = [
    { index: 2, at: 120 },
    { index: 0, at: 480 },
    { index: 1, at: 300 },
  ]
  expect(judgeSnap(hits, 3, () => 0.5)).toEqual({ loser: 0, kind: 'last', group: [0] })
})

test('못 친 사람이 있으면 그 사람, 여럿이면 그중 rng', () => {
  expect(judgeSnap([{ index: 1, at: 100 }], 2, () => 0.5)).toEqual({ loser: 0, kind: 'missed', group: [0] })
  expect(judgeSnap([{ index: 1, at: 100 }], 3, () => 0.99)).toEqual({ loser: 2, kind: 'missed', group: [0, 2] })
  expect(judgeSnap([], 3, () => 0).loser).toBe(0)
})
