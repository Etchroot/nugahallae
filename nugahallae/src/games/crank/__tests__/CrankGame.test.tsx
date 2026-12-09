import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { CrankGame } from '../CrankGame'
import { RECORD_END_MS } from '../../shared/timing'
import { DURATION_MS } from '../logic'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))
vi.mock('../../../platform/sound', () => ({ playSfx: vi.fn() }))

const order = drawPieces(3, () => 0.5)
// jsdom은 손잡이 원의 크기가 0이라 중심이 (0, 0)이다.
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
const mount = (onFinish = vi.fn(), people = order) => {
  render(<CrankGame order={people} onFinish={onFinish} rng={() => 0.5} now={now} />)
  return onFinish
}
const start = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: '시작' }))
}
const dial = () => screen.getByTestId('crank-dial')
const at = (deg: number, radius = 100) => {
  const rad = (deg * Math.PI) / 180
  return { clientX: radius * Math.cos(rad), clientY: radius * Math.sin(rad), pointerId: 1 }
}
const down = (deg = 0) => fireEvent.pointerDown(dial(), at(deg))
/** 30도씩 steps번 돌린다(12번이 한 바퀴). dir -1이면 반대 방향 */
const spin = (steps: number, from = 0, dir = 1) => {
  for (let k = 1; k <= steps; k++) fireEvent.pointerMove(dial(), at(from + dir * k * 30))
}
const turns = () => screen.getByTestId('crank-turns').textContent
/** 한 사람이 steps × 30도를 돌리고 5초가 끝날 때까지 기다린다 */
const playRound = (steps: number) => {
  start()
  down()
  spin(steps)
  advance(DURATION_MS + 16)
}
const next = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: /^(다음 사람|결과 보기)$/ }))
}

test('규칙 띠·차례·시작 버튼이 보이고 시작 전에는 돌려도 쌓이지 않는다', () => {
  mount()
  expect(screen.getByText('5초 동안 많이 돌리기 가장 적으면 벌칙')).toBeTruthy()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[0].animalName)
  down()
  spin(12)
  expect(turns()).toBe('0.0바퀴')
})

test('한 바퀴 돌리면 1.0바퀴, 되돌아간 만큼은 쌓이지 않는다', () => {
  mount()
  start()
  down()
  spin(12)
  expect(turns()).toBe('1.0바퀴')
  spin(6, 0, -1)
  expect(turns()).toBe('1.0바퀴')
  // 되돌아간 곳에서 다시 앞으로 가도, 전에 간 곳을 넘어서야 쌓인다
  spin(6, -180)
  expect(turns()).toBe('1.0바퀴')
  spin(6, 0)
  expect(turns()).toBe('1.5바퀴')
})

test('좌우로 흔들기만 해서는 쌓이지 않는다', () => {
  mount()
  start()
  down()
  for (let k = 0; k < 40; k++) {
    fireEvent.pointerMove(dial(), at(30))
    fireEvent.pointerMove(dial(), at(-30))
  }
  expect(turns()).toBe('0.0바퀴')
})

test('반대 방향으로만 돌려도 똑같이 센다', () => {
  mount()
  start()
  down()
  spin(24, 0, -1)
  expect(turns()).toBe('2.0바퀴')
})

test('중심 가까이에서 움직인 것은 세지 않는다', () => {
  mount()
  start()
  fireEvent.pointerDown(dial(), at(0, 5))
  for (let k = 1; k <= 12; k++) fireEvent.pointerMove(dial(), at(k * 30, 5))
  expect(turns()).toBe('0.0바퀴')
  expect(screen.getByText('돌리기 시작하면 5초 측정')).toBeTruthy()
})

test('5초는 시작 버튼이 아니라 첫 움직임부터 잰다', () => {
  mount()
  start()
  advance(4000)
  down()
  expect(screen.getByText('돌리기 시작하면 5초 측정')).toBeTruthy()
  spin(6)
  advance(4000)
  expect(screen.getByText('남은 시간 1.0초')).toBeTruthy()
  spin(6, 180)
  expect(turns()).toBe('1.0바퀴')
  advance(1016)
  expect(screen.getByText('끝')).toBeTruthy()
  spin(12) // 끝난 뒤에는 쌓이지 않는다
  expect(turns()).toBe('1.0바퀴')
})

test('끝까지 진행하면 가장 적게 감은 사람으로 onFinish 1회', () => {
  const onFinish = mount()
  playRound(36) // 3.0바퀴
  next()
  expect(turns()).toBe('0.0바퀴')
  playRound(18) // 1.5바퀴
  next()
  playRound(24) // 2.0바퀴
  expect(screen.queryByRole('button', { name: '다음 사람' })).toBeNull()
  next()
  const items = screen.getAllByRole('listitem')
  expect(items[0].textContent).toContain('3.0바퀴')
  expect(items[2].textContent).toContain(pieceLabel(order[1]))
  expect(screen.getByRole('status').textContent).toBe(`${pieceLabel(order[1])}\n1.5바퀴로 가장 적게 감음`)
  act(() => {
    vi.advanceTimersByTime(RECORD_END_MS - 1)
  })
  expect(onFinish).not.toHaveBeenCalled()
  act(() => {
    vi.advanceTimersByTime(5000)
  })
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[1])
})

test('진행 중 언마운트하면 타이머가 남지 않는다', () => {
  const onFinish = vi.fn()
  const { unmount } = render(<CrankGame order={order} onFinish={onFinish} rng={() => 0.5} now={now} />)
  start()
  down()
  spin(3)
  advance(300)
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  expect(onFinish).not.toHaveBeenCalled()
})
