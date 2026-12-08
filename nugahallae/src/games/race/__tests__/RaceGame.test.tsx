import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { RaceGame } from '../RaceGame'
import { makeRace } from '../logic'
import { END_EFFECT_MS } from '../../shared/timing'
import { haptic } from '../../../platform/sdk'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))
vi.mock('../../../platform/sound', () => ({ playSfx: vi.fn() }))

const order = drawPieces(4, () => 0.5)
const lcg = (seed: number) => {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return s / 2147483647
  }
}
const expected = makeRace(order.length, lcg(21))
let clock = 0
const now = () => clock

beforeEach(() => {
  vi.useFakeTimers()
  vi.mocked(haptic).mockClear()
  clock = 0
})
afterEach(() => vi.useRealTimers())

const run = (ms: number) => {
  clock += ms
  act(() => { vi.advanceTimersByTime(16) })
}
const mount = (onFinish = vi.fn()) => {
  const view = render(<RaceGame order={order} onFinish={onFinish} rng={lcg(21)} now={now} />)
  return { onFinish, ...view }
}
const positions = () => screen.getAllByTestId('race-runner').map((el) => Number(el.dataset.pos))

test('출발 전에는 모두 출발선에 있고 출발 버튼이 보인다', () => {
  mount()
  expect(screen.getByText('끝까지 지켜보기. 꼴찌면 벌칙')).toBeTruthy()
  expect(screen.getByText('출발 누르면 함께 달리기')).toBeTruthy()
  expect(positions()).toEqual([0, 0, 0, 0])
  expect(screen.getByRole('button', { name: '출발' })).toBeTruthy()
})

test('출발하면 주입한 시간에 맞춰 달리고 버튼은 사라진다', () => {
  mount()
  clock = 1000
  fireEvent.click(screen.getByRole('button', { name: '출발' }))
  expect(screen.queryByRole('button', { name: '출발' })).toBeNull()
  run(3000)
  const mid = positions()
  for (const p of mid) {
    expect(p).toBeGreaterThan(0)
    expect(p).toBeLessThan(1)
  }
  expect(screen.getAllByTestId('race-rank').every((el) => el.textContent === '')).toBe(true)
})

test('들어온 순서대로 등수가 붙고 꼴찌가 onFinish로 한 번 불린다', () => {
  const { onFinish } = mount()
  fireEvent.click(screen.getByRole('button', { name: '출발' }))
  run(expected.endMs - 1)
  const ranks = screen.getAllByTestId('race-rank').map((el) => el.textContent)
  expected.ranks.forEach((rank, i) => expect(ranks[i]).toBe(rank === 4 ? '' : `${rank}등`))
  expect(onFinish).not.toHaveBeenCalled()
  run(1)
  expect(screen.getAllByTestId('race-rank')[expected.loser].textContent).toBe('꼴찌')
  expect(screen.getByText(`${pieceLabel(order[expected.loser])} 꼴찌 도착`)).toBeTruthy()
  expect(haptic).toHaveBeenCalledTimes(1)
  expect(vi.getTimerCount()).toBe(1)
  act(() => { vi.advanceTimersByTime(END_EFFECT_MS) })
  act(() => { vi.advanceTimersByTime(5000) })
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[expected.loser])
})

test('달리는 도중 언마운트하면 타이머가 남지 않는다', () => {
  const { onFinish, unmount } = mount()
  fireEvent.click(screen.getByRole('button', { name: '출발' }))
  run(2000)
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  act(() => { vi.advanceTimersByTime(20000) })
  expect(onFinish).not.toHaveBeenCalled()
})
