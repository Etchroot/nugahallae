import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { RunawayGame } from '../RunawayGame'
import { LIMIT_MS, MAX_STAY_MS, makeStays, makeSteps } from '../logic'
import { RECORD_END_MS } from '../../shared/timing'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))

const order = drawPieces(2, () => 0.5)
const seeded = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0
  return seed / 4294967296
}
// 컴포넌트와 같은 순서로 뽑는다: 머무는 시간 한 번, 자리는 사람마다
const setRng = seeded(9)
const stays = makeStays(setRng)
const sets = order.map(() => makeSteps(setRng, stays))
const steps = sets[0]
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
  // 같은 씨앗이면 위의 sets와 같다
  const view = render(<RunawayGame order={order} onFinish={onFinish} rng={seeded(9)} now={now} />)
  return { onFinish, ...view }
}
const btn = () => screen.getByTestId('runaway-btn')
const hits = () => Number(screen.getByTestId('runaway-hits').dataset.hits)
const start = () => {
  advance(500)
  fireEvent.click(screen.getByRole('button', { name: '시작' }))
}
const next = () => {
  advance(500)
  fireEvent.click(screen.getByRole('button', { name: /^(다음 사람|결과 보기)$/ }))
}
/** 버튼이 자리를 옮길 때마다 gap ms 뒤에 눌러 다섯 번을 채운다 */
const playFive = (gap: number) => {
  for (let n = 0; n < 5; n++) {
    if (n > 0) advance(gap)
    fireEvent.pointerDown(btn())
  }
}

test('시작 전에는 버튼이 없고, 시작하면 첫 자리에 나타난다', () => {
  mount()
  expect(screen.getByText('달아나기 전에 다섯 번 누르기 가장 느리면 벌칙')).toBeTruthy()
  expect(screen.queryByTestId('runaway-btn')).toBeNull()
  start()
  expect(btn().style.left).toBe(`${steps[0].x * 100}%`)
  expect(btn().style.top).toBe(`${steps[0].y * 100}%`)
})

test('버튼은 정해진 시간에 다음 자리로 옮겨 간다', () => {
  mount()
  start()
  advance(steps[0].until - 1)
  expect(btn().style.left).toBe(`${steps[0].x * 100}%`)
  advance(17)
  expect(btn().style.left).toBe(`${steps[1].x * 100}%`)
  advance(steps[3].at + 20 - (steps[0].until + 16))
  expect(btn().style.left).toBe(`${steps[3].x * 100}%`)
})

test('한 자리에서는 한 번만 눌리고, 누른 버튼은 옮겨 갈 때까지 사라진다', () => {
  mount()
  start()
  fireEvent.pointerDown(btn())
  expect(hits()).toBe(1)
  expect(screen.queryByTestId('runaway-btn')).toBeNull()
  advance(MAX_STAY_MS)
  fireEvent.pointerDown(btn())
  expect(hits()).toBe(2)
})

test('이미 달아난 시각에 누르면 세지 않는다', () => {
  mount()
  start()
  const stale = btn()
  // 화면이 갱신되기 전에 시간만 지난 경우
  clock += steps[0].until + 5
  fireEvent.pointerDown(stale)
  expect(hits()).toBe(0)
})

test('다섯 번 누른 시간이 기록되고, 오래 걸린 사람이 벌칙으로 한 번 불린다', () => {
  const { onFinish } = mount()
  start()
  playFive(MAX_STAY_MS)
  expect(screen.getByTestId('runaway-status').textContent).toBe('3.20초')
  next()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[1].animalName)
  start()
  playFive(MAX_STAY_MS * 2)
  expect(screen.getByTestId('runaway-status').textContent).toBe('6.40초')
  next()
  const items = screen.getAllByRole('listitem')
  expect(items[1].textContent).toContain(pieceLabel(order[1]))
  advance(RECORD_END_MS)
  advance(5000)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[1])
})

test('30초가 지나면 누른 횟수로 끝난다', () => {
  mount()
  start()
  fireEvent.pointerDown(btn())
  advance(LIMIT_MS)
  expect(screen.getByTestId('runaway-status').textContent).toBe('30초 (1번 누름)')
})

test('진행 중 언마운트하면 타이머가 남지 않고 onFinish도 없다', () => {
  const { onFinish, unmount } = mount()
  start()
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  advance(LIMIT_MS * 2)
  expect(onFinish).not.toHaveBeenCalled()
})

test('자리는 사람마다 다르고 머무는 시간은 같다', () => {
  mount()
  start()
  expect(btn().style.left).toBe(`${sets[0][0].x * 100}%`)
  playFive(MAX_STAY_MS)
  next()
  start()
  expect(btn().style.left).toBe(`${sets[1][0].x * 100}%`)
  expect(btn().style.top).toBe(`${sets[1][0].y * 100}%`)
  expect(sets[1].map((s) => [s.x, s.y])).not.toEqual(sets[0].map((s) => [s.x, s.y]))
  expect(sets[1].map((s) => s.until)).toEqual(sets[0].map((s) => s.until))
})
