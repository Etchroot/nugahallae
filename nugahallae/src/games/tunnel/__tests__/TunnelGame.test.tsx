import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces } from '../../../domain/pieces'
import { TunnelGame } from '../TunnelGame'
import { AUTO_MS, ENTRY, PRESS_LOCK_MS, START_X, exitMs, makeSpeeds } from '../logic'
import { RECORD_END_MS } from '../../shared/timing'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))

const order = drawPieces(2, () => 0.5)
const speeds = makeSpeeds(() => 0.5)
// 정답 시각은 계산 오차를 피하려고 올림해 쓴다(차이는 0.01초 단위로 반올림된다)
const EXITS = speeds.map((v) => Math.ceil(exitMs(v)))
let clock = 0
const now = () => clock

beforeEach(() => {
  vi.useFakeTimers()
  clock = 0
})
afterEach(() => {
  vi.useRealTimers()
  setVisibility('visible')
})

function setVisibility(v: 'visible' | 'hidden') {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v })
}

const advance = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })
const run = (ms: number) => {
  clock += ms
  advance(16)
}
const tap = (name: string | RegExp) => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name }))
}
const pressNow = () => fireEvent.pointerDown(screen.getByRole('button', { name: '지금' }))
/** 세 번을 각각 정답보다 offs[i]ms 늦게(음수면 빨리) 누른다 */
const playTurn = (offs: number[]) => {
  offs.forEach((off, i) => {
    tap(i === 0 ? '시작' : '다음 차')
    run(EXITS[i] + off)
    pressNow()
  })
}

test('차는 터널에 들어가면 보이지 않고, 누르기 전에는 나오지 않는다', () => {
  render(<TunnelGame order={order} onFinish={vi.fn()} rng={() => 0.5} now={now} />)
  expect(screen.getByText('차가 나올 순간에 누르기 가장 어긋나면 벌칙')).toBeTruthy()
  tap('시작')
  run(400)
  expect(screen.getByTestId('tunnel-car')).toBeTruthy()
  run(EXITS[0] - 400 - 200) // 터널 안
  expect(screen.queryByTestId('tunnel-car')).toBeNull()
  run(200 + 1000) // 나올 시각을 1초 넘겼지만 아직 안 눌렀다
  expect(screen.queryByTestId('tunnel-car')).toBeNull()
  pressNow()
  const car = screen.getByTestId('tunnel-car')
  expect(Number(car.getAttribute('data-x'))).toBeGreaterThan(ENTRY)
  expect(screen.getByText('1.00초 늦음')).toBeTruthy()
})

test('출발 전에도 차가 길 안쪽에 다 보인다', () => {
  render(<TunnelGame order={order} onFinish={vi.fn()} rng={() => 0.5} now={now} />)
  expect(Number(screen.getByTestId('tunnel-car').getAttribute('data-x'))).toBe(START_X)
  expect(START_X).toBeGreaterThanOrEqual(0.13)
})

test('차 빠르기는 사람마다 새로 뽑는다', () => {
  // 첫 사람은 rng 5번(섞기 2 + 속도 3)을 0.5로, 그 뒤는 0.1로 뽑는다
  let calls = 0
  const rng = () => (calls++ < 5 ? 0.5 : 0.1)
  render(<TunnelGame order={order} onFinish={vi.fn()} rng={rng} now={now} />)
  playTurn([0, 0, 0])
  expect(screen.getByText('딱 맞음 · 차이 합 0.00초')).toBeTruthy()
  tap('다음 사람')
  // 같은 시각에 눌러도 차가 달라 딱 맞지 않는다
  tap('시작')
  run(EXITS[0])
  pressNow()
  expect(screen.queryByText('딱 맞음')).toBeNull()
})

test('시작 직후의 연타는 누른 것으로 치지 않는다', () => {
  render(<TunnelGame order={order} onFinish={vi.fn()} rng={() => 0.5} now={now} />)
  tap('시작')
  clock += PRESS_LOCK_MS - 1
  pressNow()
  expect(screen.getByRole('button', { name: '지금' })).toBeTruthy()
})

test('터널을 지나고 2초가 넘도록 안 누르면 2초 차이로 자동 확정된다', () => {
  render(<TunnelGame order={order} onFinish={vi.fn()} rng={() => 0.5} now={now} />)
  tap('시작')
  run(EXITS[0] + AUTO_MS - 2)
  expect(screen.getByRole('button', { name: '지금' })).toBeTruthy()
  run(500)
  expect(screen.queryByRole('button', { name: '지금' })).toBeNull()
  expect(screen.getByText('2.00초 늦음')).toBeTruthy()
  expect(screen.getByRole('button', { name: '다음 차' })).toBeTruthy()
  expect(vi.getTimerCount()).toBe(0)
})

test('끝까지 하면 차이 합이 가장 큰 사람으로 onFinish가 한 번 불린다', () => {
  const onFinish = vi.fn()
  render(<TunnelGame order={order} onFinish={onFinish} rng={() => 0.5} now={now} />)
  playTurn([100, -200, 300]) // 0.60초
  expect(screen.getByText('0.30초 늦음 · 차이 합 0.60초')).toBeTruthy()
  tap('다음 사람')
  expect(screen.getByTestId('turn-label').textContent).toContain(order[1].animalName)
  playTurn([-500, 400, 1000]) // 1.90초
  tap('결과 보기')
  const items = screen.getAllByRole('listitem')
  expect(items[0].textContent).toContain('차이 합 0.60초')
  expect(items[1].textContent).toContain(order[1].animalName)
  expect(items[1].textContent).toContain('차이 합 1.90초')
  advance(RECORD_END_MS - 1)
  expect(onFinish).not.toHaveBeenCalled()
  advance(5000)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[1])
})

test('달리는 도중 화면이 가려지면 같은 차를 다시 한다', () => {
  render(<TunnelGame order={order} onFinish={vi.fn()} rng={() => 0.5} now={now} />)
  tap('시작')
  run(800)
  setVisibility('hidden')
  act(() => { document.dispatchEvent(new Event('visibilitychange')) })
  setVisibility('visible')
  expect(screen.getByText('다시 하기')).toBeTruthy()
  expect(vi.getTimerCount()).toBe(0)
  tap('시작')
  run(EXITS[0])
  pressNow()
  expect(screen.getByText('딱 맞음')).toBeTruthy()
})

test('진행 중 언마운트하면 타이머가 남지 않는다', () => {
  const onFinish = vi.fn()
  const { unmount } = render(<TunnelGame order={order} onFinish={onFinish} rng={() => 0.5} now={now} />)
  tap('시작')
  run(500)
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  expect(onFinish).not.toHaveBeenCalled()
})
