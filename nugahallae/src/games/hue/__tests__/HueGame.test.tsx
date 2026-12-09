import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces } from '../../../domain/pieces'
import { HueGame } from '../HueGame'
import { makeTargetSets } from '../logic'
import { RECORD_END_MS } from '../../shared/timing'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))

const order = drawPieces(2, () => 0.5)
// rng=0.5 → 목표 180, 0 / 막대 시작 0, 180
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
const slider = () => screen.getByLabelText('색 막대') as HTMLInputElement
const slide = (h: number) => fireEvent.change(slider(), { target: { value: String(h) } })
const playTurn = (a: number, b: number) => {
  tap('시작')
  slide(a)
  tap('확정')
  slide(b)
  tap('확정')
}

test('시작 전에는 색을 숨기고 막대가 잠겨 있다', () => {
  render(<HueGame order={order} onFinish={vi.fn()} rng={() => 0.5} now={now} />)
  expect(screen.getByText('같은 색 만들기 가장 다르면 벌칙')).toBeTruthy()
  expect(screen.getByTestId('turn-label').textContent).toContain(`${order[0].animalName} 차례`)
  expect(slider().disabled).toBe(true)
  expect(screen.getByTestId('hue-target').getAttribute('data-hue')).toBeNull()
})

test('막대는 0~359이고 시작 위치는 목표와 90도 이상 떨어져 있으며 숫자는 보이지 않는다', () => {
  render(<HueGame order={order} onFinish={vi.fn()} rng={() => 0.5} now={now} />)
  tap('시작')
  expect(slider().min).toBe('0')
  expect(slider().max).toBe('359')
  expect(slider().value).toBe('0')
  expect(screen.getByTestId('hue-target').getAttribute('data-hue')).toBe('180')
  slide(123)
  expect(screen.getByTestId('hue-mine').getAttribute('data-hue')).toBe('123')
  expect(document.body.textContent).not.toContain('123')
  tap('확정')
  // 두 번째 문제: 목표 0, 막대는 180에서 시작
  expect(screen.getByTestId('hue-target').getAttribute('data-hue')).toBe('0')
  expect(slider().value).toBe('180')
})

test('두 문제를 마치면 색 차이 합 보인다(색상환 거리)', () => {
  render(<HueGame order={order} onFinish={vi.fn()} rng={() => 0.5} now={now} />)
  playTurn(170, 350) // 10 + 10
  expect(screen.getByText('색 차이 합 20도')).toBeTruthy()
  expect(slider().disabled).toBe(true)
})

test('끝까지 하면 색 차이 합 가장 큰 사람으로 onFinish가 한 번 불린다', () => {
  const onFinish = vi.fn()
  render(<HueGame order={order} onFinish={onFinish} rng={() => 0.5} now={now} />)
  playTurn(120, 40) // 60 + 40
  tap('다음 사람')
  expect(screen.getByTestId('turn-label').textContent).toContain(order[1].animalName)
  playTurn(180, 5) // 0 + 5
  tap('결과 보기')
  const items = screen.getAllByRole('listitem')
  expect(items[1].textContent).toContain(order[0].animalName)
  expect(items[1].textContent).toContain('색 차이 합 100도')
  advance(RECORD_END_MS - 1)
  expect(onFinish).not.toHaveBeenCalled()
  advance(5000)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[0])
})

test('사람마다 목표 색이 다르고 앞사람 손잡이 위치는 남지 않는다', () => {
  const seeded = (s: number) => () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
  const sets = makeTargetSets(seeded(3), 2)
  expect(sets[0]).not.toEqual(sets[1])
  render(<HueGame order={order} onFinish={vi.fn()} rng={seeded(3)} now={now} />)
  tap('시작')
  expect(screen.getByTestId('hue-target').getAttribute('data-hue')).toBe(String(sets[0][0]))
  slide(200)
  tap('확정')
  slide(227)
  tap('확정')
  tap('다음 사람')
  expect(slider().value).toBe('0')
  tap('시작')
  expect(screen.getByTestId('hue-target').getAttribute('data-hue')).toBe(String(sets[1][0]))
})
