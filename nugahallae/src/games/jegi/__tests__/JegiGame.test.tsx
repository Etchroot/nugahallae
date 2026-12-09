import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { JegiGame } from '../JegiGame'
import { FOOT, KICK_LOCK_MS, MAX_KICKS, PEAK, flightMs, groundMs } from '../logic'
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
  const view = render(<JegiGame order={order} onFinish={onFinish} rng={() => 0.5} now={now} />)
  return { onFinish, ...view }
}
const yard = () => screen.getByTestId('jegi-yard')
const height = () => Number(yard().dataset.height)
const status = () => screen.getByTestId('jegi-status').textContent
const start = () => {
  advance(500)
  fireEvent.click(screen.getByRole('button', { name: '시작' }))
}
const next = () => {
  advance(500)
  fireEvent.click(screen.getByRole('button', { name: /^(다음 사람|결과 보기)$/ }))
}
/** 제기가 발 높이로 돌아오는 순간마다 n번 찬다 */
const kickTimes = (n: number) => {
  for (let k = 0; k < n; k++) {
    advance(flightMs(k))
    fireEvent.pointerDown(yard())
  }
}

test('처음에는 규칙 띠·차례·시작 버튼이 보이고 시작 전 탭은 아무 일도 없다', () => {
  mount()
  expect(screen.getByText('구간 안에서 차기 가장 적으면 벌칙')).toBeTruthy()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[0].animalName)
  fireEvent.pointerDown(yard())
  expect(screen.getByRole('button', { name: '시작' })).toBeTruthy()
})

test('제기는 시간에 따라 올랐다가 떨어진다', () => {
  mount()
  start()
  advance(flightMs(0) / 2)
  expect(height()).toBeCloseTo(PEAK, 2)
  advance(flightMs(0) / 2)
  expect(height()).toBeCloseTo(FOOT, 2)
})

test('구간 안에서 누르면 횟수가 늘고 다시 올라간다(아래 버튼으로도)', () => {
  mount()
  start()
  kickTimes(1)
  expect(status()).toBe('1번')
  advance(flightMs(1))
  fireEvent.pointerDown(screen.getByRole('button', { name: '차기' }))
  expect(status()).toBe('2번')
  advance(flightMs(2) / 2)
  expect(height()).toBeCloseTo(PEAK, 2)
})

test('찬 직후의 연타는 무시된다', () => {
  mount()
  start()
  kickTimes(1)
  advance(KICK_LOCK_MS - 1)
  fireEvent.pointerDown(yard())
  expect(status()).toBe('1번')
})

test('시작 직후 첫 제기가 오르는 동안의 누름은 무시된다', () => {
  mount()
  start()
  advance(250)
  fireEvent.pointerDown(screen.getByRole('button', { name: '차기' }))
  expect(status()).toBe('0번')
  advance(flightMs(0) / 2 - 250 - 1)
  fireEvent.pointerDown(yard())
  expect(status()).toBe('0번')
  advance(flightMs(0) / 2 + 1)
  fireEvent.pointerDown(yard())
  expect(status()).toBe('1번')
})

test('구간 밖(오르는 중)에서 누르면 끝난다', () => {
  mount()
  start()
  kickTimes(2)
  advance(flightMs(2) / 2)
  fireEvent.pointerDown(yard())
  expect(status()).toBe('구간 밖에서 참 · 2번')
  expect(screen.getByRole('button', { name: '다음 사람' })).toBeTruthy()
})

test('바닥에 닿으면 끝나고, 적게 찬 사람이 벌칙으로 한 번 불린다', () => {
  const { onFinish } = mount()
  start()
  kickTimes(4)
  advance(Math.ceil(groundMs(4)) + 16)
  expect(status()).toBe('바닥에 떨어짐 · 4번')
  next()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[1].animalName)
  start()
  kickTimes(1)
  advance(Math.ceil(groundMs(1)) + 16)
  expect(status()).toBe('바닥에 떨어짐 · 1번')
  next()
  const items = screen.getAllByRole('listitem')
  expect(items[1].textContent).toContain(pieceLabel(order[1]))
  expect(screen.getByRole('status').textContent).toContain('1번으로 가장 적음')
  advance(RECORD_END_MS)
  advance(5000)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[1])
})

test('30번을 채우면 바로 끝난다', () => {
  mount()
  start()
  kickTimes(MAX_KICKS)
  expect(status()).toBe('끝까지 성공 · 30번')
  expect(vi.getTimerCount()).toBe(0)
})

test('진행 중 언마운트하면 타이머가 남지 않고 onFinish도 없다', () => {
  const { onFinish, unmount } = mount()
  start()
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  advance(60000)
  expect(onFinish).not.toHaveBeenCalled()
})
