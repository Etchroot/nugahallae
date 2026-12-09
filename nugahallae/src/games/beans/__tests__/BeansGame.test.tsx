import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { BeansGame } from '../BeansGame'
import { BOWL, LIMIT_MS, homeOf } from '../logic'
import { RECORD_END_MS } from '../../shared/timing'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))

const order = drawPieces(2, () => 0.5)
const W = 400
const H = 200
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
  const view = render(<BeansGame order={order} onFinish={onFinish} rng={() => 0.5} now={now} />)
  return { onFinish, ...view }
}
const table = () => {
  const el = screen.getByTestId('beans-table')
  el.getBoundingClientRect = () =>
    ({ left: 0, top: 0, width: W, height: H, right: W, bottom: H, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect
  return el
}
const beans = () => screen.getAllByTestId('beans-bean')
const inCount = () => beans().filter((b) => b.dataset.in === 'true').length
/** i번 콩을 (x, y) 위치(0~1)까지 끌어다 놓는다 */
const dragTo = (i: number, x: number, y: number) => {
  const h = homeOf(i)
  const t = table()
  fireEvent.pointerDown(beans()[i], { clientX: h.x * W, clientY: h.y * H, pointerId: 1 })
  fireEvent.pointerMove(t, { clientX: x * W, clientY: y * H, pointerId: 1 })
  fireEvent.pointerUp(t, { clientX: x * W, clientY: y * H, pointerId: 1 })
}
const toBowl = (i: number) => dragTo(i, BOWL.cx, BOWL.cy)
const start = () => {
  advance(500)
  fireEvent.click(screen.getByRole('button', { name: '시작' }))
}
const next = () => {
  advance(500)
  fireEvent.click(screen.getByRole('button', { name: /^(다음 사람|결과 보기)$/ }))
}

test('처음에는 콩 12개가 접시에 있고 시작 전에는 끌리지 않는다', () => {
  mount()
  expect(screen.getByText('콩을 그릇에 담기 가장 적으면 벌칙')).toBeTruthy()
  expect(screen.getByTestId('beans-status').textContent).toBe('10초 안에 콩을 그릇으로 끌기')
  expect(beans()).toHaveLength(12)
  toBowl(0)
  expect(inCount()).toBe(0)
})

test('그릇 위에서 놓으면 담기고, 밖에서 놓으면 제자리로 돌아간다', () => {
  mount()
  start()
  dragTo(0, 0.5, 0.02)
  expect(inCount()).toBe(0)
  const h = homeOf(0)
  expect(beans()[0].style.left).toBe(`${h.x * 100}%`)
  toBowl(0)
  expect(inCount()).toBe(1)
  // 이미 담긴 콩은 다시 끌리지 않는다
  dragTo(0, 0.1, 0.1)
  expect(inCount()).toBe(1)
  expect(screen.getByTestId('beans-status').textContent).toContain('1개')
})

test('끄는 동안 콩이 손가락을 따라온다', () => {
  mount()
  start()
  const t = table()
  fireEvent.pointerDown(beans()[3], { clientX: 40, clientY: 40, pointerId: 1 })
  fireEvent.pointerMove(t, { clientX: 200, clientY: 100, pointerId: 1 })
  expect(beans()[3].style.left).toBe('50%')
  expect(beans()[3].style.top).toBe('50%')
  fireEvent.pointerCancel(t, { pointerId: 1 })
  expect(beans()[3].style.left).toBe(`${homeOf(3).x * 100}%`)
})

test('10초가 지나면 끝나고, 적게 담은 사람이 벌칙으로 한 번 불린다', () => {
  const { onFinish } = mount()
  start()
  for (let i = 0; i < 5; i++) toBowl(i)
  advance(LIMIT_MS)
  expect(screen.getByTestId('beans-status').textContent).toBe('5개')
  next()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[1].animalName)
  expect(inCount()).toBe(0)
  start()
  for (let i = 0; i < 3; i++) toBowl(i)
  advance(LIMIT_MS)
  expect(screen.getByTestId('beans-status').textContent).toBe('3개')
  next()
  const items = screen.getAllByRole('listitem')
  expect(items[1].textContent).toContain(pieceLabel(order[1]))
  expect(screen.getByRole('status').textContent).toContain('3개로 가장 적게 담음')
  advance(RECORD_END_MS)
  advance(5000)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[1])
})

test('12개를 다 담으면 바로 끝나고 걸린 시간이 함께 남는다', () => {
  mount()
  start()
  advance(4000)
  for (let i = 0; i < 12; i++) toBowl(i)
  expect(screen.getByTestId('beans-status').textContent).toBe('12개 (4.00초)')
  expect(vi.getTimerCount()).toBe(0)
})

test('진행 중 언마운트하면 타이머가 남지 않고 onFinish도 없다', () => {
  const { onFinish, unmount } = mount()
  start()
  toBowl(0)
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  advance(LIMIT_MS * 2)
  expect(onFinish).not.toHaveBeenCalled()
})
