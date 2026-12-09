import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { Sum10Game } from '../Sum10Game'
import { MAX_MS, makeBoards } from '../logic'
import { RECORD_END_MS } from '../../shared/timing'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))

function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

const order = drawPieces(2, () => 0.5)
// 사람마다 자리가 다른 판: 게임과 같은 순서로 만들어 둔다
const boards = makeBoards(seeded(6), order.length)
const board = boards[0]
/** 짝 8쌍(칸 번호) */
const pairsOf = (cells: number[]) => {
  const left = cells.map((v, i) => ({ v, i }))
  const out: [number, number][] = []
  while (left.length > 0) {
    const a = left.shift()!
    const k = left.findIndex((b) => a.v + b.v === 10)
    out.push([a.i, left.splice(k, 1)[0].i])
  }
  return out
}
const pairs = pairsOf(board)
/** 합이 10이 아닌 두 칸 */
const badPairOf = (cells: number[]) => {
  for (let i = 0; i < cells.length; i++)
    for (let j = i + 1; j < cells.length; j++) if (cells[i] + cells[j] !== 10) return [i, j]
  throw new Error('no bad pair')
}
let clock = 0
const now = () => clock

beforeEach(() => {
  vi.useFakeTimers()
  clock = 0
})
afterEach(() => vi.useRealTimers())

const mount = (onFinish = vi.fn()) => {
  render(<Sum10Game order={order} onFinish={onFinish} rng={seeded(6)} now={now} />)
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
const cell = (i: number) => screen.getByTestId(`sum10-cell-${i}`)
const tap = (i: number) => fireEvent.pointerDown(cell(i))
const clearAll = (stepMs: number, who = 0) => {
  for (const [a, b] of pairsOf(boards[who])) {
    clock += stepMs
    tap(a)
    tap(b)
  }
}

test('시작 전에는 숫자가 가려져 있고, 시작하면 16칸이 보인다', () => {
  mount()
  expect(screen.getByText('합이 10인 짝 지우기 가장 느리면 벌칙')).toBeTruthy()
  expect(cell(0).textContent).toBe('')
  start()
  board.forEach((v, i) => expect(cell(i).textContent).toBe(String(v)))
})

test('합이 10이면 사라지고, 아니면 선택이 풀리며 1초가 더해진다', () => {
  mount()
  start()
  const [a, b] = pairs[0]
  tap(a)
  expect(cell(a).className).toContain('sum10-on')
  tap(b)
  expect(cell(a).className).toContain('sum10-gone')
  expect(cell(b).className).toContain('sum10-gone')
  const rest = board.map((_, i) => i).filter((i) => i !== a && i !== b)
  const x = rest[0]
  const y = rest.find((i) => i !== x && board[i] + board[x] !== 10)!
  tap(x)
  tap(y)
  expect(cell(x).className).not.toContain('sum10-on')
  expect(cell(y).className).not.toContain('sum10-gone')
  expect(screen.getByTestId('sum10-note').textContent).toBe('합이 10 아님. 1초 추가')
  expect(screen.getByTestId('sum10-time').textContent).toBe('1.0초')
})

test('모두 지우면 기록이 나오고, 오래 걸린 사람이 onFinish로 한 번', () => {
  const onFinish = mount()
  start()
  clearAll(500)
  expect(screen.getByTestId('sum10-time').textContent).toBe('4.00초')
  expect(screen.getByTestId('sum10-note').textContent).toBe('모두 지움')
  next()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[1].animalName)
  start()
  // 둘째 사람의 판: 숫자 묶음은 같고 자리만 다르다
  expect(boards[1]).not.toEqual(board)
  expect([...boards[1]].sort()).toEqual([...board].sort())
  boards[1].forEach((v, i) => expect(cell(i).textContent).toBe(String(v)))
  // 한 번 틀리고(1초 추가) 같은 속도로 지운다 → 5초
  const badPair = badPairOf(boards[1])
  tap(badPair[0])
  tap(badPair[1])
  clearAll(500, 1)
  expect(screen.getByTestId('sum10-time').textContent).toBe('5.00초')
  next()
  const items = screen.getAllByRole('listitem')
  expect(items[1].textContent).toContain(pieceLabel(order[1]))
  expect(items[1].textContent).toContain('5.00초')
  act(() => { vi.advanceTimersByTime(RECORD_END_MS + 5000) })
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[1])
})

test('45초가 지나면 남은 칸 수와 함께 끝난다', () => {
  mount()
  start()
  tap(pairs[0][0])
  tap(pairs[0][1])
  clock += MAX_MS
  act(() => { vi.advanceTimersByTime(200) })
  expect(screen.getByTestId('sum10-note').textContent).toBe('시간 종료 · 14칸 남음')
  expect(screen.getByTestId('sum10-time').textContent).toBe('45.00초')
})

test('진행 중 언마운트 → 타이머 정리, onFinish 없음', () => {
  const onFinish = vi.fn()
  const { unmount } = render(<Sum10Game order={order} onFinish={onFinish} now={now} />)
  start()
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  act(() => { vi.advanceTimersByTime(90000) })
  expect(onFinish).not.toHaveBeenCalled()
})
