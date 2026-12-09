import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces } from '../../../domain/pieces'
import { TrackingGame } from '../TrackingGame'
import { DURATION_MS, makePath, targetAt } from '../logic'
import { RECORD_END_MS } from '../../shared/timing'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))

const order = drawPieces(2, () => 0.5)
const path = makePath(() => 0.5)
let clock = 0
let t0 = 0
const now = () => clock

beforeEach(() => {
  vi.useFakeTimers()
  clock = 0
  t0 = 0
})
afterEach(() => {
  vi.useRealTimers()
  setVisibility('visible')
})

function setVisibility(v: 'visible' | 'hidden') {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v })
}

const advance = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })
const tap = (name: string | RegExp) => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name }))
}
const stage = () => screen.getByTestId('tracking-stage')
const target = () => screen.getByTestId('tracking-target')
const at = (p: { x: number; y: number }) => ({ clientX: p.x, clientY: p.y, pointerId: 1 })
const here = () => targetAt(path, clock - t0)
/** 표적 위에 손을 올려 시작한다 */
const touch = () => {
  t0 = clock
  fireEvent.pointerDown(stage(), at(here()))
}
/** 100ms씩 total만큼 흘린다. follow면 손가락이 표적을 따라간다 */
const pass = (total: number, follow: boolean) => {
  for (let k = 0; k < total; k += 100) {
    clock += 100
    if (follow) fireEvent.pointerMove(stage(), at(here()))
    advance(16)
  }
}
const lift = () => fireEvent.pointerUp(stage(), at(here()))
const mount = (onFinish = vi.fn()) => {
  render(<TrackingGame order={order} onFinish={onFinish} rng={() => 0.5} now={now} />)
  return onFinish
}

test('시작 전 터치는 무시되고, 첫 터치부터 표적이 움직인다', () => {
  mount()
  expect(screen.getByText('표적 놓치지 않기 가장 짧으면 벌칙')).toBeTruthy()
  const before = target().style.left
  fireEvent.pointerDown(stage(), at(here()))
  fireEvent.pointerUp(stage(), at(here()))
  clock += 1000
  advance(1000)
  expect(target().style.left).toBe(before)
  expect(vi.getTimerCount()).toBe(0)
  tap('시작')
  advance(1000)
  expect(target().style.left).toBe(before)
  touch()
  pass(500, true)
  expect(target().style.left).not.toBe(before)
})

test('손가락이 표적 안에 있을 때만 표적 색이 바뀐다', () => {
  mount()
  tap('시작')
  expect(target().className).not.toContain('tracking-on')
  touch()
  expect(target().className).toContain('tracking-on')
  const p = here()
  fireEvent.pointerMove(stage(), at({ x: p.x + 40, y: p.y }))
  expect(target().className).not.toContain('tracking-on')
  fireEvent.pointerMove(stage(), at({ x: p.x + 20, y: p.y }))
  expect(target().className).toContain('tracking-on')
  lift()
  expect(target().className).not.toContain('tracking-on')
})

test('10초 내내 따라가면 100%, 절반만 따라가면 50%', () => {
  mount()
  tap('시작')
  touch()
  pass(DURATION_MS - 100, true)
  expect(screen.queryByRole('button', { name: '다음 사람' })).toBeNull()
  pass(100, true)
  expect(screen.getByText('표적 위 시간 100.0%')).toBeTruthy()
  expect(vi.getTimerCount()).toBe(0)
  tap('다음 사람')
  tap('시작')
  touch()
  pass(5000, true)
  lift()
  pass(5000, false)
  expect(screen.getByText('표적 위 시간 50.0%')).toBeTruthy()
})

test('끝까지 하면 비율이 가장 낮은 사람으로 onFinish가 한 번 불린다', () => {
  const onFinish = mount()
  tap('시작')
  touch()
  pass(3000, true)
  lift()
  pass(7000, false) // 30%
  tap('다음 사람')
  expect(screen.getByTestId('turn-label').textContent).toContain(order[1].animalName)
  tap('시작')
  touch()
  pass(8000, true)
  lift()
  pass(2000, false) // 80%
  tap('결과 보기')
  const items = screen.getAllByRole('listitem')
  expect(items[0].textContent).toContain('80.0%')
  expect(items[1].textContent).toContain(order[0].animalName)
  expect(items[1].textContent).toContain('30.0%')
  expect(items[1].className).toContain('rg-lose')
  advance(RECORD_END_MS - 1)
  expect(onFinish).not.toHaveBeenCalled()
  advance(5000)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[0])
})

test('표적이 가는 길은 사람마다 새로 뽑는다', () => {
  // 첫 사람 길에 rng 8번(축 2개 × 파동 2개 × 빠르기·위상), 그 뒤는 다른 값
  let calls = 0
  const rng = () => (calls++ < 8 ? 0.5 : 0.1)
  render(<TrackingGame order={order} onFinish={() => {}} rng={rng} now={now} />)
  tap('시작')
  touch()
  pass(DURATION_MS, false)
  const first = target().style.left
  tap('다음 사람')
  tap('시작')
  touch()
  pass(DURATION_MS, false)
  expect(target().style.left).not.toBe(first)
})

test('표적 위에 있으면 무대 테두리도 바뀐다', () => {
  mount()
  tap('시작')
  touch()
  expect(stage().className).toContain('tracking-stage-on')
  lift()
  expect(stage().className).not.toContain('tracking-stage-on')
})

test('도중에 화면이 가려지면 같은 사람이 처음부터 다시 한다', () => {
  mount()
  tap('시작')
  touch()
  pass(4000, false)
  setVisibility('hidden')
  act(() => { document.dispatchEvent(new Event('visibilitychange')) })
  setVisibility('visible')
  expect(screen.getByText('다시 하기')).toBeTruthy()
  expect(vi.getTimerCount()).toBe(0)
  tap('시작')
  touch()
  pass(DURATION_MS, true)
  expect(screen.getByText('표적 위 시간 100.0%')).toBeTruthy()
})

test('진행 중 언마운트하면 타이머가 남지 않는다', () => {
  const onFinish = vi.fn()
  const { unmount } = render(<TrackingGame order={order} onFinish={onFinish} rng={() => 0.5} now={now} />)
  tap('시작')
  touch()
  pass(500, true)
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  expect(onFinish).not.toHaveBeenCalled()
})
