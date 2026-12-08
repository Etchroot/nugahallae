import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { StackGame } from '../StackGame'
import { BASE, DROP_LOCK_MS, LIMIT_MS, MAX_FLOORS, land, movingX } from '../logic'
import type { Block } from '../logic'
import { RECORD_END_MS } from '../../shared/timing'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))

const order = drawPieces(2, () => 0.5)
let clock = 0
const now = () => clock

beforeEach(() => {
  vi.useFakeTimers()
  clock = 0
})
afterEach(() => vi.useRealTimers())

const advance = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })
const mount = (onFinish = vi.fn()) => {
  render(<StackGame order={order} onFinish={onFinish} rng={() => 0.5} now={now} />)
  return onFinish
}
const start = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: '시작' }))
}
/** 블록이 나온 뒤 ms가 지났을 때 놓는다 */
const dropAfter = (ms: number) => {
  clock += ms
  advance(ms)
  fireEvent.pointerDown(screen.getByRole('button', { name: '놓기' }))
}
const next = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: /^(다음 사람|결과 보기)$/ }))
}
const count = () => screen.getByTestId('stack-count').textContent
/** 맨 위 블록 top, 쌓은 층 floors일 때 조건에 맞게 떨어지는 시각 */
const findDrop = (top: Block, floors: number, ok: (b: Block | null) => boolean) => {
  for (let t = DROP_LOCK_MS + 10; t < 8000; t += 10) if (ok(land(top, movingX(top.w, floors, t)))) return t
  throw new Error('조건에 맞는 시각이 없다')
}

test('규칙 띠·차례·시작 버튼, 0층에서 시작', () => {
  mount()
  expect(screen.getByText('블록 맞춰 쌓기. 가장 적게 쌓으면 벌칙')).toBeTruthy()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[0].animalName)
  expect(screen.getByRole('button', { name: '시작' })).toBeTruthy()
  expect(count()).toBe('0층')
})

test('겹치면 한 층 오르고, 겹치지 않으면 끝. 층수가 적은 사람이 벌칙', () => {
  const onFinish = mount()
  // 첫 사람: 0층은 정확히 가운데(600ms) → 1층에서 한 번 더 성공 → 2층에서 빗나감
  start()
  dropAfter(600)
  expect(count()).toBe('1층')
  const t1 = findDrop(BASE, 1, (b) => b !== null)
  const top2 = land(BASE, movingX(BASE.w, 1, t1))!
  dropAfter(t1)
  expect(count()).toBe('2층')
  dropAfter(findDrop(top2, 2, (b) => b === null))
  expect(count()).toBe('2층')
  expect(screen.getByText('겹치지 않음')).toBeTruthy()
  expect(screen.queryByRole('button', { name: '놓기' })).toBeNull()
  next()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[1].animalName)
  expect(count()).toBe('0층')
  // 둘째 사람: 200ms에 놓아 반쪽만 걸침(1층) → 다음 블록은 바로 놓아 빗나감
  start()
  dropAfter(200)
  expect(count()).toBe('1층')
  dropAfter(200)
  expect(count()).toBe('1층')
  next()
  const items = screen.getAllByRole('listitem')
  expect(items[0].textContent).toContain('2층')
  expect(items[1].textContent).toContain(pieceLabel(order[1]))
  expect(items[1].className).toContain('rg-lose')
  expect(screen.getByRole('status').textContent).toContain('1층으로 가장 낮음')
  advance(RECORD_END_MS - 1)
  expect(onFinish).not.toHaveBeenCalled()
  advance(5000)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[1])
})

test('새 블록이 나온 직후의 입력은 무시된다', () => {
  mount()
  start()
  clock += DROP_LOCK_MS - 1
  fireEvent.pointerDown(screen.getByRole('button', { name: '놓기' }))
  expect(count()).toBe('0층')
  clock += 1
  fireEvent.pointerDown(screen.getByTestId('stack-field'))
  expect(count()).toBe('1층')
})

test('딱 맞추기만 하면 20층에서 끝난다', () => {
  mount()
  start()
  for (let f = 0; f < MAX_FLOORS; f++) {
    dropAfter(findDrop(BASE, f, (b) => b !== null && b.w === BASE.w))
  }
  expect(count()).toBe('20층')
  expect(screen.getByText('끝까지 쌓음')).toBeTruthy()
  expect(screen.getByRole('button', { name: '다음 사람' })).toBeTruthy()
})

test('제한 시간이 지나면 그때까지 쌓은 층수로 끝난다', () => {
  mount()
  start()
  dropAfter(600)
  clock += LIMIT_MS
  advance(32)
  expect(screen.getByText('시간 종료')).toBeTruthy()
  expect(count()).toBe('1층')
})

test('진행 중 언마운트하면 타이머가 남지 않고 onFinish도 없다', () => {
  const onFinish = vi.fn()
  const { unmount } = render(<StackGame order={order} onFinish={onFinish} rng={() => 0.5} now={now} />)
  start()
  advance(300)
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  advance(40000)
  expect(onFinish).not.toHaveBeenCalled()
})
