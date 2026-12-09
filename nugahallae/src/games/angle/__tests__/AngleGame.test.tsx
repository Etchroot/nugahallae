import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces } from '../../../domain/pieces'
import { AngleGame } from '../AngleGame'
import { CX, CY } from '../logic'
import { RECORD_END_MS } from '../../shared/timing'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))

const order = drawPieces(2, () => 0.5)
// rng=0.5 → 목표 90도, 120도
let clock = 0
const now = () => clock

beforeEach(() => {
  vi.useFakeTimers()
  clock = 0
})
afterEach(() => vi.useRealTimers())

const advance = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })
const tap = (name: string | RegExp) => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name }))
}
const point = (deg: number) => {
  const rad = (deg * Math.PI) / 180
  return { clientX: CX + 100 * Math.cos(rad), clientY: CY - 100 * Math.sin(rad), pointerId: 1 }
}
const dial = () => screen.getByTestId('angle-dial')
const aim = (deg: number) => {
  fireEvent.pointerDown(dial(), point(deg > 90 ? deg - 20 : deg + 20))
  fireEvent.pointerMove(dial(), point(deg))
  fireEvent.pointerUp(dial(), point(deg))
}
const playTurn = (a: number, b: number) => {
  tap('시작')
  aim(a)
  tap('확정')
  tap('다음 문제')
  aim(b)
  tap('확정')
}

test('시작 전에는 목표를 숨기고, 시작하면 목표 각도를 보여 준다', () => {
  render(<AngleGame order={order} onFinish={vi.fn()} rng={() => 0.5} now={now} />)
  expect(screen.getByText('바늘을 그 각도로 오차가 크면 벌칙')).toBeTruthy()
  expect(screen.getByTestId('turn-label').textContent).toContain(`${order[0].animalName} 차례`)
  expect(screen.getByTestId('angle-target').textContent).toBe('?')
  tap('시작')
  expect(screen.getByTestId('angle-target').textContent).toBe('90도')
})

test('시작 전에는 바늘이 움직이지 않는다', () => {
  render(<AngleGame order={order} onFinish={vi.fn()} rng={() => 0.5} now={now} />)
  const before = screen.getByTestId('angle-needle').getAttribute('x2')
  aim(30)
  expect(screen.getByTestId('angle-needle').getAttribute('x2')).toBe(before)
})

test('정한 뒤에는 정답 바늘과 오차가 보이고, 다음 문제로 넘어간다', () => {
  render(<AngleGame order={order} onFinish={vi.fn()} rng={() => 0.5} now={now} />)
  tap('시작')
  expect(screen.queryByTestId('angle-answer')).toBeNull()
  aim(100)
  tap('확정')
  expect(screen.getByTestId('angle-answer')).toBeTruthy()
  expect(screen.getByText('오차 10.0도')).toBeTruthy()
  tap('다음 문제')
  expect(screen.getByTestId('angle-target').textContent).toBe('120도')
  expect(screen.queryByTestId('angle-answer')).toBeNull()
  aim(100)
  tap('확정')
  expect(screen.getByText('오차 20.0도 · 오차 합 30.0도')).toBeTruthy()
})

test('끝까지 하면 오차 합이 가장 큰 사람으로 onFinish가 한 번 불린다', () => {
  const onFinish = vi.fn()
  render(<AngleGame order={order} onFinish={onFinish} rng={() => 0.5} now={now} />)
  playTurn(100, 100) // 10 + 20
  tap('다음 사람')
  expect(screen.getByTestId('turn-label').textContent).toContain(order[1].animalName)
  playTurn(90, 120) // 0
  tap('결과 보기')
  const items = screen.getAllByRole('listitem')
  expect(items[1].textContent).toContain(order[0].animalName)
  expect(items[1].textContent).toContain('오차 합 30.0도')
  expect(items[1].className).toContain('rg-lose')
  advance(RECORD_END_MS - 1)
  expect(onFinish).not.toHaveBeenCalled()
  advance(5000)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[0])
})

test('정하기 직후의 연타는 다음 단계를 건너뛰지 않는다', () => {
  render(<AngleGame order={order} onFinish={vi.fn()} rng={() => 0.5} now={now} />)
  tap('시작')
  tap('확정')
  clock += 100
  fireEvent.click(screen.getByRole('button', { name: '다음 문제' }))
  expect(screen.getByRole('button', { name: '다음 문제' })).toBeTruthy()
})

test('사람마다 다른 각도가 나온다', () => {
  // 첫 사람 15·45도, 둘째 사람 165·135도
  const seq = [0, 0, 0.9999, 0.9999]
  let i = 0
  const rng = () => seq[Math.min(i++, seq.length - 1)]
  render(<AngleGame order={order} onFinish={vi.fn()} rng={rng} now={now} />)
  tap('시작')
  expect(screen.getByTestId('angle-target').textContent).toBe('15도')
  tap('확정')
  tap('다음 문제')
  expect(screen.getByTestId('angle-target').textContent).toBe('45도')
  tap('확정')
  tap('다음 사람')
  expect(screen.getByTestId('angle-target').textContent).toBe('?')
  tap('시작')
  expect(screen.getByTestId('angle-target').textContent).toBe('165도')
})
