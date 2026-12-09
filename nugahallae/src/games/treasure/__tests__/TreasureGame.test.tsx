import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces } from '../../../domain/pieces'
import { TreasureGame } from '../TreasureGame'
import { DWELL_MS, LIMIT_MS, treasureFor } from '../logic'
import { RECORD_END_MS } from '../../shared/timing'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))

const order = drawPieces(2, () => 0.5)
// rng=0.5 → 보물은 중심의 왼쪽 (64, 160)
const T = treasureFor(() => 0.5)
const FAR = { x: 300, y: 300 }
let clock = 0
const now = () => clock

beforeEach(() => {
  vi.useFakeTimers()
  clock = 0
})
afterEach(() => vi.useRealTimers())

const advance = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })
/** 시간을 ms만큼 흘리고 한 번 갱신한다 */
const run = (ms: number) => {
  clock += ms
  advance(16)
}
const tap = (name: string | RegExp) => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name }))
}
const stage = () => screen.getByTestId('treasure-stage')
const at = (p: { x: number; y: number }) => ({ clientX: p.x, clientY: p.y, pointerId: 1 })
const down = (p: { x: number; y: number }) => fireEvent.pointerDown(stage(), at(p))
const move = (p: { x: number; y: number }) => fireEvent.pointerMove(stage(), at(p))
const up = (p: { x: number; y: number }) => fireEvent.pointerUp(stage(), at(p))
const mount = (onFinish = vi.fn()) => {
  render(<TreasureGame order={order} onFinish={onFinish} rng={() => 0.5} now={now} />)
  return onFinish
}
/** 먼 곳에 손을 대고 ms 뒤에 보물 위로 가서 머문다 → 기록은 ms + 0.4초 */
const findAfter = (ms: number) => {
  tap('시작')
  down(FAR)
  run(ms)
  move(T)
  run(DWELL_MS)
}

test('시작 전 터치는 무시되고, 가까울수록 원이 커지고 진해진다', () => {
  mount()
  expect(screen.getByText('원이 커지는 쪽으로 이동 가장 늦으면 벌칙')).toBeTruthy()
  down(FAR)
  expect(screen.queryByTestId('treasure-ring')).toBeNull()
  up(FAR)
  tap('시작')
  down(FAR)
  const far = screen.getByTestId('treasure-ring')
  const farSize = parseFloat(far.style.width)
  const farOpacity = parseFloat(far.style.opacity)
  move({ x: T.x + 60, y: T.y })
  const near = screen.getByTestId('treasure-ring')
  expect(parseFloat(near.style.width)).toBeGreaterThan(farSize)
  expect(parseFloat(near.style.opacity)).toBeGreaterThan(farOpacity)
  expect(screen.queryByTestId('treasure-spot')).toBeNull()
})

test('보물 위에서 0.4초 머물러야 찾은 것이고, 스쳐 지나가면 안 된다', () => {
  mount()
  tap('시작')
  down(FAR)
  run(1000)
  move(T)
  run(DWELL_MS - 100)
  move(FAR) // 벗어남 → 머문 시간이 처음부터
  run(500)
  expect(screen.queryByTestId('treasure-spot')).toBeNull()
  move(T)
  run(DWELL_MS - 1)
  expect(screen.queryByTestId('treasure-spot')).toBeNull()
  run(1)
  expect(screen.getByTestId('treasure-spot')).toBeTruthy()
  // 1000 + 300 + 500 + 400 = 2200ms
  expect(screen.getByText('찾음 · 2.20초')).toBeTruthy()
})

test('손을 떼면 머문 시간이 끊기지만 시계는 계속 간다', () => {
  mount()
  tap('시작')
  down(T)
  run(300)
  up(T)
  run(1000)
  expect(screen.queryByTestId('treasure-spot')).toBeNull()
  down(T)
  run(DWELL_MS)
  expect(screen.getByText('찾음 · 1.70초')).toBeTruthy()
})

test('30초 안에 못 찾으면 30초로 끝난다', () => {
  mount()
  tap('시작')
  down(FAR)
  run(LIMIT_MS - 1)
  expect(screen.queryByTestId('treasure-spot')).toBeNull()
  run(1)
  expect(screen.getByText('30초 지남. 보물은 여기')).toBeTruthy()
  expect(screen.getByTestId('treasure-spot')).toBeTruthy()
  expect(vi.getTimerCount()).toBe(0)
})

test('끝까지 하면 가장 오래 걸린 사람으로 onFinish가 한 번 불린다', () => {
  const onFinish = mount()
  findAfter(3000) // 3.40초
  tap('다음 사람')
  expect(screen.getByTestId('turn-label').textContent).toContain(order[1].animalName)
  findAfter(1000) // 1.40초
  tap('결과 보기')
  const items = screen.getAllByRole('listitem')
  expect(items[0].textContent).toContain('1.40초')
  expect(items[1].textContent).toContain(order[0].animalName)
  expect(items[1].textContent).toContain('3.40초')
  advance(RECORD_END_MS - 1)
  expect(onFinish).not.toHaveBeenCalled()
  advance(5000)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[0])
})

test('사람이 바뀌면 보물 방향과 거리를 새로 뽑는다', () => {
  // [방향, 거리] 순서로 쓴다
  const seq = [0.5, 0.5, 0.25, 1]
  let i = 0
  const rng = () => seq[Math.min(i++, seq.length - 1)]
  render(<TreasureGame order={order} onFinish={vi.fn()} rng={rng} now={now} />)
  tap('시작')
  down(T)
  run(DWELL_MS)
  const first = screen.getByTestId('treasure-spot')
  const firstLeft = first.style.left
  tap('다음 사람')
  tap('시작')
  // 방향 0.25, 거리 최대 → 중심의 아래쪽 (160, 292)
  down({ x: 160, y: 292 })
  run(DWELL_MS)
  const second = screen.getByTestId('treasure-spot')
  expect(second.style.left).not.toBe(firstLeft)
  expect(second.style.left).toBe('50%')
  expect(second.style.top).toBe('91.25%')
})

test('진행 중 언마운트하면 타이머가 남지 않는다', () => {
  const onFinish = vi.fn()
  const { unmount } = render(<TreasureGame order={order} onFinish={onFinish} rng={() => 0.5} now={now} />)
  tap('시작')
  down(FAR)
  run(500)
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  expect(onFinish).not.toHaveBeenCalled()
})
