import { test, expect } from 'vitest'
import {
  CELL_COUNT, COLS, LIMIT_MS, ROWS, STAIN_LEVELS, cellAt, cellsOnPath, makeRecord, makeStains, recordText, scoreOf,
  whyText,
} from '../logic'
import { drawPieces } from '../../../domain/pieces'

const pieces = drawPieces(2, () => 0.5)

test('창문은 가로 8 × 세로 10칸', () => {
  expect(COLS).toBe(8)
  expect(ROWS).toBe(10)
  expect(CELL_COUNT).toBe(80)
})

test('얼룩 진하기는 칸마다 rng로 정하고 범위를 벗어나지 않는다', () => {
  const s = makeStains(() => 0.999999)
  expect(s).toHaveLength(80)
  expect(Math.max(...s)).toBe(STAIN_LEVELS - 1)
  expect(makeStains(() => 0).every((v) => v === 0)).toBe(true)
})

test('위치 → 칸 번호, 창문 밖은 -1', () => {
  expect(cellAt(0, 0)).toBe(0)
  expect(cellAt(0.99, 0)).toBe(7)
  expect(cellAt(0.01, 0.99)).toBe(72)
  expect(cellAt(0.5, 0.5)).toBe(5 * 8 + 4)
  expect(cellAt(-0.01, 0.5)).toBe(-1)
  expect(cellAt(1, 0.5)).toBe(-1)
  expect(cellAt(0.5, 1.2)).toBe(-1)
  expect(cellAt(Number.NaN, 0.5)).toBe(-1)
})

test('빠르게 그은 선도 사이 칸을 모두 지난다', () => {
  expect(cellsOnPath(0.01, 0.05, 0.99, 0.05)).toEqual([0, 1, 2, 3, 4, 5, 6, 7])
  expect(cellsOnPath(0.05, 0.01, 0.05, 0.99)).toEqual([0, 8, 16, 24, 32, 40, 48, 56, 64, 72])
  expect(cellsOnPath(0.3, 0.3, 0.3, 0.3)).toEqual([cellAt(0.3, 0.3)])
  // 창문 밖으로 나간 부분은 빠진다
  expect(cellsOnPath(0.9, 0.05, 1.5, 0.05)).toEqual([7])
})

test('기록: 다 지우면 시간, 못 지우면 30초 + 남은 칸', () => {
  const ok = makeRecord(pieces[0], 8234.4, 0)
  expect(ok).toEqual({ piece: pieces[0], ms: 8234, left: 0 })
  expect(recordText(ok)).toBe('8.23초')
  expect(whyText(ok)).toBe('8.23초로 가장 느림')
  const late = makeRecord(pieces[1], 12345, 3)
  expect(late.ms).toBe(LIMIT_MS)
  expect(recordText(late)).toBe('33초 (3칸 남음)')
  expect(whyText(late)).toBe('3칸 못 지움')
  expect(scoreOf(late)).toBeGreaterThan(scoreOf(makeRecord(pieces[0], LIMIT_MS, 0)))
  expect(scoreOf(makeRecord(pieces[0], 0, 5))).toBeGreaterThan(scoreOf(late))
})
