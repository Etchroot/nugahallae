import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { SnapGame } from '../SnapGame'
import { FLIP_MS, LIMIT_MS, MATCH_MIN } from '../logic'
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
let pid = 0
const press = (i: number) => {
  const e = new Event('pointerdown', { bubbles: true, cancelable: true })
  Object.assign(e, { pointerId: ++pid, pointerType: 'touch' })
  fireEvent(tile(i), e)
}
const card = (k: number) => screen.getByTestId(`snap-card-${k}`).textContent
const same = () => card(0) === card(1)

// rng 0 → 3번째 바뀜에 같은 그림
const begin = (onFinish = vi.fn(), rng = () => 0) => {
  render(<SnapGame order={order} onFinish={onFinish} rng={rng} now={now} />)
  advance(500)
  fireEvent.click(screen.getByRole('button', { name: '시작' }))
  return onFinish
}
const toMatch = () => advance(FLIP_MS * MATCH_MIN)

test('1초마다 카드가 바뀌고 3번째 바뀜 전에는 서로 다른 그림', () => {
  begin()
  expect(screen.getByText('같은 그림이면 치기. 가장 늦으면 벌칙')).toBeTruthy()
  expect(same()).toBe(false)
  const flips = () => screen.getByTestId('snap-cards').getAttribute('data-flip')
  expect(flips()).toBe('0')
  advance(FLIP_MS)
  expect(flips()).toBe('1')
  expect(same()).toBe(false)
  advance(FLIP_MS)
  expect(same()).toBe(false)
  advance(FLIP_MS)
  expect(flips()).toBe('3')
  expect(same()).toBe(true)
  advance(FLIP_MS)
  expect(flips()).toBe('3')
})

test('모두 치면 가장 늦게 친 사람이 벌칙, onFinish 1회', () => {
  const onFinish = begin()
  toMatch()
  advance(200)
  press(1)
  advance(100)
  press(2)
  advance(150)
  expect(onFinish).not.toHaveBeenCalled()
  press(0)
  expect(screen.getByText(`${pieceLabel(order[0])} 가장 늦음`)).toBeTruthy()
  advance(END_EFFECT_MS)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[0])
  advance(LIMIT_MS * 3)
  expect(onFinish).toHaveBeenCalledTimes(1)
})

test('2초 안에 못 친 사람이 벌칙', () => {
  const onFinish = begin()
  toMatch()
  advance(300)
  press(0)
  press(2)
  advance(LIMIT_MS - 300)
  expect(screen.getByText(`${pieceLabel(order[1])} 못 침`)).toBeTruthy()
  advance(END_EFFECT_MS)
  expect(onFinish).toHaveBeenCalledWith(order[1])
})

test('못 친 사람이 여럿이면 그중 무작위', () => {
  const onFinish = begin(vi.fn(), () => 0)
  toMatch()
  press(1)
  advance(LIMIT_MS)
  expect(screen.getByText(`${pieceLabel(order[0])} 못 침 (동점자 중 랜덤)`)).toBeTruthy()
  advance(END_EFFECT_MS)
  expect(onFinish).toHaveBeenCalledWith(order[0])
})

test('다른 그림일 때 치면 바로 벌칙', () => {
  const onFinish = begin()
  advance(FLIP_MS + 200)
  press(2)
  expect(screen.getByText(`${pieceLabel(order[2])} 다른 그림에 침`)).toBeTruthy()
  advance(END_EFFECT_MS)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[2])
  advance(FLIP_MS * 10)
  expect(onFinish).toHaveBeenCalledTimes(1)
})

test('시작 전에는 쳐도 아무 일 없다 / 언마운트하면 onFinish가 불리지 않는다', () => {
  const onFinish = vi.fn()
  const { unmount } = render(<SnapGame order={order} onFinish={onFinish} rng={() => 0} now={now} />)
  press(0)
  advance(5000)
  expect(onFinish).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: '시작' }))
  toMatch()
  unmount()
  advance(LIMIT_MS * 3)
  expect(onFinish).not.toHaveBeenCalled()
})
