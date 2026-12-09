import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { SlideGame } from '../SlideGame'
import { BUILTIN, MAX_MS, makeBoards, slideTo, solve } from '../logic'
import type { Dir } from '../logic'
import { RECORD_END_MS } from '../../shared/timing'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))

const order = drawPieces(2, () => 0.5)
// rng가 0.5만 내면 조건에 맞는 판이 안 나와 첫 사람은 내장 판, 둘째 사람은 그 판을 뒤집은 판을 쓴다
const boards = makeBoards(() => 0.5, 2)
const path = solve(BUILTIN)!
const KEY: Record<Dir, string> = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' }
let clock = 0
const now = () => clock

beforeEach(() => {
  vi.useFakeTimers()
  clock = 0
})
afterEach(() => vi.useRealTimers())

const mount = (onFinish = vi.fn()) => {
  render(<SlideGame order={order} onFinish={onFinish} rng={() => 0.5} now={now} />)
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
const key = (d: Dir) => fireEvent.keyDown(window, { key: KEY[d] })
const swipe = (d: Dir) => {
  const board = screen.getByTestId('slide-board')
  const to = { up: [100, 40], down: [100, 160], left: [40, 100], right: [160, 100] }[d]
  fireEvent.pointerDown(board, { clientX: 100, clientY: 100, pointerId: 1 })
  fireEvent.pointerUp(board, { clientX: to[0], clientY: to[1], pointerId: 1 })
}
const posNow = () => Number(screen.getByTestId('slide-piece').getAttribute('data-pos'))
const solveIt = (stepMs: number, how: (d: Dir) => void, who = 0) => {
  for (const d of solve(boards[who])!) {
    clock += stepMs
    how(d)
  }
}

test('시작 전에는 판이 가려져 있고, 시작하면 말이 보인다', () => {
  mount()
  expect(screen.getByText('밀어서 출구에 멈추기 가장 느리면 벌칙')).toBeTruthy()
  expect(screen.queryByTestId('slide-piece')).toBeNull()
  expect(screen.queryByText('출구')).toBeNull()
  start()
  expect(posNow()).toBe(BUILTIN.start)
  expect(screen.getByText('출구')).toBeTruthy()
})

test('밀면 벽까지 미끄러지고, 짧게 누른 것은 밀기가 아니다', () => {
  mount()
  start()
  const board = screen.getByTestId('slide-board')
  fireEvent.pointerDown(board, { clientX: 100, clientY: 100, pointerId: 1 })
  fireEvent.pointerUp(board, { clientX: 105, clientY: 104, pointerId: 1 })
  expect(posNow()).toBe(BUILTIN.start)
  swipe(path[0])
  expect(posNow()).toBe(slideTo(BUILTIN, BUILTIN.start, path[0]))
})

test('출구에 멈추면 기록이 나오고, 오래 걸린 사람이 onFinish로 한 번', () => {
  const onFinish = mount()
  start()
  solveIt(1000, key)
  expect(screen.getByTestId('slide-time').textContent).toBe(`${path.length}.00초`)
  expect(screen.getByTestId('slide-note').textContent).toBe('출구 도착')
  next()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[1].animalName)
  start()
  // 둘째 사람의 판은 첫 사람과 다르고, 풀이 수는 같다
  expect(boards[1]).not.toEqual(boards[0])
  expect(solve(boards[1])!.length).toBe(path.length)
  expect(posNow()).toBe(boards[1].start)
  solveIt(2000, swipe, 1)
  expect(screen.getByTestId('slide-time').textContent).toBe(`${path.length * 2}.00초`)
  next()
  const items = screen.getAllByRole('listitem')
  expect(items[1].textContent).toContain(pieceLabel(order[1]))
  act(() => { vi.advanceTimersByTime(RECORD_END_MS + 5000) })
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[1])
})

test('45초가 지나면 시간 초과로 끝난다', () => {
  mount()
  start()
  clock += MAX_MS
  act(() => { vi.advanceTimersByTime(200) })
  expect(screen.getByTestId('slide-note').textContent).toBe('시간 종료')
  expect(screen.getByTestId('slide-time').textContent).toBe('45.00초')
  // 끝난 뒤에는 움직이지 않는다
  const before = posNow()
  key(path[0])
  expect(posNow()).toBe(before)
})

test('진행 중 언마운트 → 타이머 정리, onFinish 없음', () => {
  const onFinish = vi.fn()
  const { unmount } = render(<SlideGame order={order} onFinish={onFinish} now={now} />)
  start()
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  act(() => { vi.advanceTimersByTime(60000) })
  expect(onFinish).not.toHaveBeenCalled()
})
