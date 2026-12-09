import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { WipeGame } from '../WipeGame'
import { LIMIT_MS } from '../logic'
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

const advance = (ms: number) =>
  act(() => {
    clock += ms
    vi.advanceTimersByTime(ms)
  })
const mount = (onFinish = vi.fn()) => {
  const view = render(<WipeGame order={order} onFinish={onFinish} rng={() => 0.5} now={now} />)
  return { onFinish, ...view }
}
/** 창문을 80×100px로 본다(한 칸 10px) */
const pane = () => {
  const el = screen.getByTestId('wipe-pane')
  el.getBoundingClientRect = () =>
    ({ left: 0, top: 0, width: 80, height: 100, right: 80, bottom: 100, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect
  return el
}
const swipeRow = (row: number) => {
  const y = row * 10 + 5
  fireEvent.pointerDown(pane(), { clientX: 1, clientY: y, pointerId: 1 })
  fireEvent.pointerMove(pane(), { clientX: 79, clientY: y, pointerId: 1 })
  fireEvent.pointerUp(pane(), { clientX: 79, clientY: y, pointerId: 1 })
}
const start = () => {
  advance(500)
  fireEvent.click(screen.getByRole('button', { name: '시작' }))
}
const next = () => {
  advance(500)
  fireEvent.click(screen.getByRole('button', { name: /^(다음 사람|결과 보기)$/ }))
}

test('처음에는 규칙 띠·차례·시작 버튼과 얼룩 80칸이 보인다', () => {
  const { container } = mount()
  expect(screen.getByText('얼룩 다 지우기 가장 느리면 벌칙')).toBeTruthy()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[0].animalName)
  expect(container.querySelectorAll('.wipe-cell')).toHaveLength(80)
  expect(container.querySelectorAll('.wipe-clean')).toHaveLength(0)
})

test('시작 전에는 문질러도 지워지지 않는다', () => {
  const { container } = mount()
  swipeRow(0)
  expect(container.querySelectorAll('.wipe-clean')).toHaveLength(0)
})

test('문지른 줄만 지워지고, 누르지 않고 움직이면 지워지지 않는다', () => {
  const { container } = mount()
  start()
  fireEvent.pointerMove(pane(), { clientX: 40, clientY: 55, pointerId: 1 })
  expect(container.querySelectorAll('.wipe-clean')).toHaveLength(0)
  swipeRow(2)
  expect(container.querySelectorAll('.wipe-clean')).toHaveLength(8)
  expect(screen.getByTestId('wipe-status').textContent).toContain('남은 얼룩 72칸')
})

test('모두 지우면 걸린 시간이 기록되고, 느린 사람이 벌칙으로 한 번 불린다', () => {
  const { onFinish } = mount()
  start()
  for (let r = 0; r < 10; r++) {
    advance(300)
    swipeRow(r)
  }
  expect(screen.getByTestId('wipe-status').textContent).toBe('3.00초')
  next()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[1].animalName)
  start()
  for (let r = 0; r < 10; r++) {
    advance(500)
    swipeRow(r)
  }
  expect(screen.getByTestId('wipe-status').textContent).toBe('5.00초')
  expect(screen.queryByRole('button', { name: '다음 사람' })).toBeNull()
  next()
  const items = screen.getAllByRole('listitem')
  expect(items[1].textContent).toContain(pieceLabel(order[1]))
  expect(items[1].className).toContain('rg-lose')
  advance(RECORD_END_MS)
  advance(5000)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[1])
})

test('30초가 지나면 남은 칸 수로 끝난다', () => {
  mount()
  start()
  swipeRow(0)
  swipeRow(1)
  advance(LIMIT_MS)
  expect(screen.getByTestId('wipe-status').textContent).toBe('94초 (64칸 남음)')
  expect(screen.getByRole('button', { name: '다음 사람' })).toBeTruthy()
})

test('진행 중 언마운트하면 타이머가 남지 않고 onFinish도 없다', () => {
  const { onFinish, unmount } = mount()
  start()
  swipeRow(0)
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  advance(LIMIT_MS * 2)
  expect(onFinish).not.toHaveBeenCalled()
})
