import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { NerveGame } from '../NerveGame'
import { BOOM_MIN_MS, SHOW_MS } from '../logic'
import { END_EFFECT_MS } from '../../shared/timing'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))

const order = drawPieces(3, () => 0.5)
let t = 0
const now = () => t

beforeEach(() => {
  vi.useFakeTimers()
  t = 10000
})
afterEach(() => vi.useRealTimers())

const advance = (ms: number) =>
  act(() => {
    t += ms
    vi.advanceTimersByTime(ms)
  })
const tile = (i: number) => screen.getByRole('button', { name: pieceLabel(order[i]) })
const pointer = (type: string, pointerId: number) => {
  const e = new Event(type, { bubbles: true, cancelable: true })
  Object.assign(e, { pointerId, pointerType: 'touch' })
  return e
}
// 손가락 번호 = 칸 번호 + 1
const press = (i: number) => fireEvent(tile(i), pointer('pointerdown', i + 1))
const lift = (i: number) => fireEvent(window, pointer('pointerup', i + 1))
const status = (i: number) => screen.getByTestId(`nerve-status-${i}`).textContent
const count = () => screen.getByTestId('nerve-count').textContent

// rng 0 → 3초에 터진다
const mount = (onFinish = vi.fn(), rng = () => 0) => {
  render(<NerveGame order={order} onFinish={onFinish} rng={rng} now={now} />)
  return onFinish
}

test('전원이 누른 순간 시작하고 숫자가 초당 10씩 오른다', () => {
  mount()
  expect(screen.getByText(/터질 때 누르고 있으면 벌칙\s+모두 떼면 먼저 뗀 사람/)).toBeTruthy()
  press(0)
  press(1)
  advance(2000)
  expect(count()).toBe('0')
  press(2)
  advance(1000)
  expect(count()).toBe('10')
})

test('시작 전에 손을 떼면 무효: 다시 눌러야 시작한다', () => {
  mount()
  press(0)
  press(1)
  lift(0)
  press(2)
  advance(1000)
  expect(count()).toBe('0')
  expect(status(0)).toBe('꾹 누르기')
  press(0)
  advance(500)
  expect(count()).toBe('5')
})

test('손을 뗀 순간의 숫자가 점수, 터질 때까지 누르고 있던 사람이 벌칙', () => {
  const onFinish = mount()
  press(0)
  press(1)
  press(2)
  advance(1200)
  lift(0)
  expect(status(0)).toBe('12점')
  advance(1300)
  lift(1)
  expect(status(1)).toBe('25점')
  advance(BOOM_MIN_MS - 2500)
  expect(count()).toBe('펑')
  expect(status(2)).toBe('0점')
  expect(onFinish).not.toHaveBeenCalled()
  advance(SHOW_MS)
  expect(screen.getByText(`${pieceLabel(order[2])} 터질 때 누르고 있음`)).toBeTruthy()
  advance(END_EFFECT_MS)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[2])
  advance(20000)
  expect(onFinish).toHaveBeenCalledTimes(1)
})

test('모두 터지기 전에 떼면 바로 끝나고 가장 먼저 뗀 사람이 벌칙', () => {
  const onFinish = mount()
  press(0)
  press(1)
  press(2)
  advance(500)
  lift(1)
  advance(700)
  lift(0)
  advance(600)
  lift(2)
  expect(count()).not.toBe('펑')
  advance(SHOW_MS)
  expect(screen.getByText(`${pieceLabel(order[1])} 가장 먼저 뗌`)).toBeTruthy()
  advance(END_EFFECT_MS)
  expect(onFinish).toHaveBeenCalledWith(order[1])
  advance(20000)
  expect(onFinish).toHaveBeenCalledTimes(1)
})

test('터질 때 누르고 있던 사람이 여럿이면 그중 무작위, 일찍 뗀 사람은 안전', () => {
  const onFinish = mount(vi.fn(), () => 0.99) // 12초 직전에 터진다
  press(0)
  press(1)
  press(2)
  advance(1000)
  lift(0)
  advance(11000)
  expect(count()).toBe('펑')
  advance(SHOW_MS)
  expect(screen.getByText(`${pieceLabel(order[2])} 터질 때 누르고 있음 (동점자 중 랜덤)`)).toBeTruthy()
  advance(END_EFFECT_MS)
  expect(onFinish).toHaveBeenCalledWith(order[2])
})

test('시작한 뒤에 다시 눌러도 점수는 바뀌지 않는다', () => {
  mount()
  press(0)
  press(1)
  press(2)
  advance(700)
  lift(0)
  advance(300)
  press(0)
  advance(300)
  lift(0)
  expect(status(0)).toBe('7점')
})

test('언마운트하면 onFinish가 불리지 않는다', () => {
  const onFinish = vi.fn()
  const { unmount } = render(<NerveGame order={order} onFinish={onFinish} rng={() => 0} now={now} />)
  press(0)
  press(1)
  press(2)
  advance(100)
  unmount()
  advance(20000)
  expect(onFinish).not.toHaveBeenCalled()
})

test('먼저 뗀 사람을 바로 따라 떼면 같은 후보가 된다', () => {
  const onFinish = mount() // rng 0 → 후보 중 첫 사람
  press(0)
  press(1)
  press(2)
  advance(500)
  lift(1) // 5점
  advance(300)
  lift(0) // 8점: 0.3초 만에 따라 뗌
  advance(1200)
  lift(2) // 20점
  advance(SHOW_MS)
  expect(screen.getByText(`${pieceLabel(order[0])} 가장 먼저 뗌 (동점자 중 랜덤)`)).toBeTruthy()
  advance(END_EFFECT_MS)
  expect(onFinish).toHaveBeenCalledWith(order[0])
})
