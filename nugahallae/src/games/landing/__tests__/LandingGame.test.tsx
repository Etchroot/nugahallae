import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { LandingGame } from '../LandingGame'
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

const run = (ms: number) => {
  for (let k = 0; k < ms; k += 16) {
    clock += 16
    act(() => { vi.advanceTimersByTime(16) })
  }
}
const mount = (onFinish = vi.fn()) => {
  render(<LandingGame order={order} onFinish={onFinish} rng={() => 0.5} now={now} />)
  return onFinish
}
const start = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: '시작' }))
}
const next = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: /^(다음 사람|결과 보기)$/ }))
}

test('규칙 띠·차례·시작 버튼이 보인다', () => {
  mount()
  expect(screen.getByText(/꾹 눌러 살살 착륙\s+세게 닿으면 벌칙/)).toBeTruthy()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[0].animalName)
  expect(screen.getByRole('button', { name: '시작' })).toBeTruthy()
})

test('누르는 동안 연료가 줄고, 떼면 멈춘다', () => {
  mount()
  start()
  fireEvent.pointerDown(screen.getByRole('button', { name: '꾹 눌러 분사' }))
  run(960)
  const w1 = parseFloat(screen.getByTestId('landing-fuel').style.width)
  expect(w1).toBeGreaterThan(66)
  expect(w1).toBeLessThan(70)
  fireEvent.pointerUp(window)
  run(320)
  expect(parseFloat(screen.getByTestId('landing-fuel').style.width)).toBe(w1)
})

test('끝까지 진행하면 더 세게 닿은 사람이 onFinish로 한 번 불린다', () => {
  const onFinish = mount()
  // 첫 사람: 그냥 떨어진다 → 53.3
  start()
  run(5000)
  expect(screen.getByTestId('landing-note').textContent).toBe('닿은 속도 53.3')
  next()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[1].animalName)
  // 둘째 사람: 처음부터 꾹 눌러 위에서 버티다 떨어진다 → 52.9
  start()
  fireEvent.pointerDown(screen.getByTestId('landing-sky'))
  run(9000)
  expect(screen.getByTestId('landing-note').textContent).toBe('닿은 속도 52.9')
  expect(screen.queryByRole('button', { name: '다음 사람' })).toBeNull()
  next()
  const items = screen.getAllByRole('listitem')
  expect(items[1].textContent).toContain(pieceLabel(order[0]))
  expect(items[1].className).toContain('rg-lose')
  act(() => { vi.advanceTimersByTime(RECORD_END_MS + 5000) })
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[0])
})

test('진행 중 언마운트 → 타이머 정리, onFinish 없음', () => {
  const onFinish = vi.fn()
  const { unmount } = render(<LandingGame order={order} onFinish={onFinish} now={now} />)
  start()
  run(320)
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  act(() => { vi.advanceTimersByTime(30000) })
  expect(onFinish).not.toHaveBeenCalled()
})
