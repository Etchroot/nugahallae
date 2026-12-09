import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { PuzzleGame } from '../PuzzleGame'
import { MAX_MS, OPTIMAL_MOVES, makeBoards, misplaced } from '../logic'
import { RECORD_END_MS } from '../../shared/timing'
import { solvePuzzle } from './solver'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))

function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

const order = drawPieces(2, () => 0.5)
const boards = makeBoards(order.length, seeded(8))
const initial = boards[0]
const path = solvePuzzle(initial)!
let clock = 0
const now = () => clock

beforeEach(() => {
  vi.useFakeTimers()
  clock = 0
})
afterEach(() => vi.useRealTimers())

const mount = (onFinish = vi.fn()) => {
  render(<PuzzleGame order={order} onFinish={onFinish} rng={seeded(8)} now={now} />)
  return onFinish
}
const start = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: '시작' }))
}
const next = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: /^(다음 사람|결과 보기)$/ }))
}
const tile = (n: number) => screen.getByRole('button', { name: String(n) })
const layout = () => {
  const out = Array<number>(9).fill(0)
  for (let n = 1; n <= 8; n++) out[Number(tile(n).getAttribute('data-at'))] = n
  return out
}
const solveIt = (stepMs: number, who = 0) => {
  for (const n of solvePuzzle(boards[who])!) {
    clock += stepMs
    fireEvent.pointerDown(tile(n))
  }
}

test('시작 전에는 숫자가 가려져 있고, 시작하면 섞인 판이 나온다', () => {
  mount()
  expect(screen.getByText('1부터 8까지 맞추기 늦으면 벌칙')).toBeTruthy()
  expect(screen.queryByRole('button', { name: '1' })).toBeNull()
  start()
  expect(layout()).toEqual(initial)
})

test('빈칸 옆 숫자만 옮겨진다', () => {
  mount()
  start()
  const blank = initial.indexOf(0)
  const far = initial.find((n, i) => n !== 0 && Math.abs((i % 3) - (blank % 3)) + Math.abs(Math.floor(i / 3) - Math.floor(blank / 3)) > 1)!
  fireEvent.pointerDown(tile(far))
  expect(layout()).toEqual(initial)
  fireEvent.pointerDown(tile(path[0]))
  expect(Number(tile(path[0]).getAttribute('data-at'))).toBe(blank)
})

test('다 맞추면 기록이 나오고, 오래 걸린 사람이 onFinish로 한 번', () => {
  const onFinish = mount()
  start()
  solveIt(1000)
  expect(screen.getByTestId('puzzle-time').textContent).toBe(`${path.length}.00초`)
  expect(screen.getByTestId('puzzle-note').textContent).toBe('완성')
  next()
  // 다음 사람은 다른 판, 가장 짧은 풀이 수는 같다
  expect(screen.getByTestId('turn-label').textContent).toContain(order[1].animalName)
  start()
  expect(layout()).toEqual(boards[1])
  expect(boards[1]).not.toEqual(initial)
  expect(solvePuzzle(boards[1])!.length).toBe(OPTIMAL_MOVES)
  expect(path.length).toBe(OPTIMAL_MOVES)
  solveIt(500, 1)
  next()
  const items = screen.getAllByRole('listitem')
  expect(items[1].textContent).toContain(pieceLabel(order[0]))
  act(() => { vi.advanceTimersByTime(RECORD_END_MS + 5000) })
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[0])
})

test('제한 시간이 지나면 남은 칸 수와 함께 끝난다', () => {
  mount()
  start()
  clock += MAX_MS
  act(() => { vi.advanceTimersByTime(200) })
  expect(screen.getByTestId('puzzle-note').textContent).toBe(`시간 초과 · ${misplaced(initial)}칸 남음`)
  expect(screen.getByTestId('puzzle-time').textContent).toBe('30.00초')
})

test('진행 중 언마운트 → 타이머 정리, onFinish 없음', () => {
  const onFinish = vi.fn()
  const { unmount } = render(<PuzzleGame order={order} onFinish={onFinish} now={now} />)
  start()
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  act(() => { vi.advanceTimersByTime(90000) })
  expect(onFinish).not.toHaveBeenCalled()
})
