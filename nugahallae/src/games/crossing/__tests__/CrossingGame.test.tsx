import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { CrossingGame, HOP_LOCK_MS } from '../CrossingGame'
import { LIMIT_MS, hitsCar, makeLaneSets } from '../logic'
import { RECORD_END_MS } from '../../shared/timing'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))

const order = drawPieces(2, () => 0.5)
const seeded = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0
  return seed / 4294967296
}
const SEED = 11
const laneSets = makeLaneSets(2, seeded(SEED))
/** 첫 사람의 길 */
const lanes = laneSets[0]
/** 시작 후 from ms 이후에 다섯 차선이 모두 비는 첫 시각 */
const allClearAfter = (from: number, who = 0) => {
  for (let t = from; t < LIMIT_MS; t += 10) if (laneSets[who].every((l) => !hitsCar(l, t))) return t
  throw new Error('다섯 차선이 모두 비는 순간이 없다')
}
/** 시작 후 from ms 이후에 첫 차선에 차가 지나가는 첫 시각 */
const firstLaneBusyAfter = (from: number) => {
  for (let t = from; t < LIMIT_MS; t += 10) if (hitsCar(lanes[0], t)) return t
  throw new Error('첫 차선에 차가 오지 않는다')
}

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
  // 컴포넌트가 rng로 처음 만드는 것이 차선이라, 같은 씨앗이면 위의 lanes와 같다
  const view = render(<CrossingGame order={order} onFinish={onFinish} rng={seeded(SEED)} now={now} />)
  return { onFinish, ...view }
}
const road = () => screen.getByTestId('crossing-road')
const row = () => Number(road().dataset.row)
const start = () => {
  advance(500)
  fireEvent.click(screen.getByRole('button', { name: '시작' }))
}
const next = () => {
  advance(500)
  fireEvent.click(screen.getByRole('button', { name: /^(다음 사람|결과 보기)$/ }))
}
/** 시작 후 at ms가 되는 순간 여섯 번 눌러 한 번에 건넌다 */
const crossAt = (at: number, sofar: number) => {
  advance(at - sofar)
  for (let i = 0; i < 6; i++) fireEvent.pointerDown(road())
}

test('처음에는 출발선에 내 동물이 있고 시작 전에는 움직이지 않는다', () => {
  mount()
  expect(screen.getByText('차를 피해 건너기 가장 느리면 벌칙')).toBeTruthy()
  expect(screen.getByTestId('crossing-me').textContent).toBe(order[0].emoji)
  expect(screen.getAllByTestId('crossing-car').length).toBeGreaterThanOrEqual(5)
  fireEvent.pointerDown(road())
  expect(row()).toBe(0)
})

test('시작 직후의 연타는 한 칸 가기로 세지 않는다', () => {
  mount()
  start()
  advance(HOP_LOCK_MS - 1)
  fireEvent.pointerDown(road())
  expect(row()).toBe(0)
})

test('차가 없는 차선으로는 한 칸 올라가고, 아래 버튼으로도 간다', () => {
  mount()
  start()
  const t = allClearAfter(HOP_LOCK_MS)
  advance(t)
  fireEvent.pointerDown(road())
  expect(row()).toBe(1)
  fireEvent.pointerDown(screen.getByRole('button', { name: '한 칸 앞으로' }))
  expect(row()).toBe(2)
})

test('차가 지나가는 차선에 들어가면 출발선으로 돌아간다', () => {
  mount()
  start()
  advance(firstLaneBusyAfter(HOP_LOCK_MS))
  fireEvent.pointerDown(road())
  expect(row()).toBe(0)
  expect(screen.getByTestId('crossing-status').textContent).toBe('차에 닿음. 처음부터')
})

test('차선에 서 있다가 차가 오면 출발선으로 돌아간다', () => {
  mount()
  start()
  const clear = allClearAfter(HOP_LOCK_MS)
  advance(clear)
  fireEvent.pointerDown(road())
  expect(row()).toBe(1)
  advance(firstLaneBusyAfter(clear) - clear + 16)
  expect(row()).toBe(0)
})

test('차는 시간이 지나면 움직인다', () => {
  mount()
  start()
  const before = screen.getAllByTestId('crossing-car').map((c) => c.style.left)
  advance(500)
  const after = screen.getAllByTestId('crossing-car').map((c) => c.style.left)
  expect(after).not.toEqual(before)
})

test('도착한 시간이 기록되고, 오래 걸린 사람이 벌칙으로 한 번 불린다', () => {
  const { onFinish } = mount()
  const t1 = allClearAfter(HOP_LOCK_MS)
  const t2 = allClearAfter(t1 + 2000, 1)
  const firstCars = screen.getAllByTestId('crossing-car').map((c) => (c as HTMLElement).style.left)
  start()
  crossAt(t1, 0)
  expect(screen.getByTestId('crossing-status').textContent).toBe(`${(t1 / 1000).toFixed(2)}초`)
  next()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[1].animalName)
  expect(row()).toBe(0)
  // 다음 사람은 차가 다른 위치에서 출발한다
  const cars = () => screen.getAllByTestId('crossing-car').map((c) => (c as HTMLElement).style.left)
  expect(laneSets[1].map((l) => l.offset)).not.toEqual(lanes.map((l) => l.offset))
  expect(laneSets[1].map((l) => [l.speed, l.period, l.carW])).toEqual(lanes.map((l) => [l.speed, l.period, l.carW]))
  expect(cars()).not.toEqual(firstCars)
  start()
  crossAt(t2, 0)
  expect(screen.getByTestId('crossing-status').textContent).toBe(`${(t2 / 1000).toFixed(2)}초`)
  next()
  const items = screen.getAllByRole('listitem')
  expect(items[1].textContent).toContain(pieceLabel(order[1]))
  advance(RECORD_END_MS)
  advance(5000)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[1])
})

test('30초가 지나면 남은 칸 수로 끝난다', () => {
  mount()
  start()
  advance(LIMIT_MS)
  expect(screen.getByTestId('crossing-status').textContent).toBe('30초 (6칸 남음)')
})

test('진행 중 언마운트하면 타이머가 남지 않고 onFinish도 없다', () => {
  const { onFinish, unmount } = mount()
  start()
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  advance(LIMIT_MS * 2)
  expect(onFinish).not.toHaveBeenCalled()
})
