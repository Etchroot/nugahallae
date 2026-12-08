import { test, expect } from 'vitest'
import { CELL_COUNT, initialState, makeBoard, pickCell, recordText, remaining, scoreOf, whyText } from '../logic'
import { drawPieces } from '../../../domain/pieces'

function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

test('판은 1~9 숫자 16개이고 합이 10인 짝으로만 이루어진다', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const b = makeBoard(seeded(seed))
    expect(b).toHaveLength(CELL_COUNT)
    const count = Array<number>(10).fill(0)
    for (const v of b) {
      expect(v).toBeGreaterThanOrEqual(1)
      expect(v).toBeLessThanOrEqual(9)
      count[v]++
    }
    for (let a = 1; a <= 4; a++) expect(count[a]).toBe(count[10 - a])
    expect(count[5] % 2).toBe(0)
  }
  expect(makeBoard(seeded(3))).toEqual(makeBoard(seeded(3)))
  expect(makeBoard(() => 0.999)).toHaveLength(CELL_COUNT)
})

test('어떤 순서로 짝을 지어도 끝까지 지울 수 있다', () => {
  for (let seed = 1; seed <= 20; seed++) {
    let s = initialState(makeBoard(seeded(seed)))
    for (let guard = 0; guard < 8; guard++) {
      const first = s.cells.findIndex((v) => v !== null)
      const second = s.cells.findIndex((v, i) => i !== first && v !== null && v + s.cells[first]! === 10)
      expect(second).toBeGreaterThanOrEqual(0)
      s = pickCell(pickCell(s, first).state, second).state
    }
    expect(remaining(s.cells)).toBe(0)
    expect(s.misses).toBe(0)
  }
})

test('고르기: 선택, 선택 풀기, 맞음, 틀림, 빈칸', () => {
  const s0 = initialState([3, 7, 4, 5, 5, 6])
  const a = pickCell(s0, 0)
  expect(a.result).toBe('select')
  expect(a.state.selected).toBe(0)
  expect(pickCell(a.state, 0).result).toBe('unselect')
  expect(pickCell(a.state, 0).state.selected).toBeNull()
  const miss = pickCell(a.state, 2)
  expect(miss.result).toBe('miss')
  expect(miss.state.selected).toBeNull()
  expect(miss.state.misses).toBe(1)
  expect(miss.state.cells).toEqual(s0.cells)
  const hit = pickCell(a.state, 1)
  expect(hit.result).toBe('match')
  expect(hit.state.cells).toEqual([null, null, 4, 5, 5, 6])
  expect(hit.state.selected).toBeNull()
  expect(hit.state.misses).toBe(0)
  expect(pickCell(hit.state, 0).result).toBe('ignore')
  expect(pickCell(hit.state, 0).state).toBe(hit.state)
  // 5 + 5
  const five = pickCell(pickCell(hit.state, 3).state, 4)
  expect(five.result).toBe('match')
  expect(remaining(five.state.cells)).toBe(2)
})

test('점수와 문구', () => {
  const [p] = drawPieces(2, () => 0.5)
  expect(scoreOf({ piece: p, ms: 12340, left: 0 })).toBeCloseTo(12.34, 10)
  expect(scoreOf({ piece: p, ms: 46000, left: 4 })).toBe(50)
  expect(recordText({ piece: p, ms: 12340, left: 0 })).toBe('12.34초')
  expect(recordText({ piece: p, ms: 46000, left: 4 })).toBe('46.00초 · 4칸 남음')
  expect(whyText({ piece: p, ms: 12340, left: 0 })).toBe('12.34초로 가장 느림')
  expect(whyText({ piece: p, ms: 46000, left: 4 })).toBe('시간 안에 못 지움(4칸 남음)')
})
