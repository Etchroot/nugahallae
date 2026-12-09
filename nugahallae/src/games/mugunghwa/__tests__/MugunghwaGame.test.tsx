import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { MugunghwaGame } from '../MugunghwaGame'
import { AWAY_MAX_MS, AWAY_MIN_MS, GOAL, LIMIT_MS, LOOK_MIN_MS, WARN_MS } from '../logic'
import { END_EFFECT_MS } from '../../shared/timing'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))

const order = drawPieces(3, () => 0.5)
let t = 0
const now = () => t

beforeEach(() => {
  vi.useFakeTimers()
  t = 10000
})
afterEach(() => vi.useRealTimers())

const advance = (ms: number) =>
  act(() => {
    t += ms
    vi.advanceTimersByTime(ms)
  })
const tile = (i: number) => screen.getByRole('button', { name: pieceLabel(order[i]) })
let pid = 0
const press = (i: number, times = 1) => {
  for (let k = 0; k < times; k++) {
    const e = new Event('pointerdown', { bubbles: true, cancelable: true })
    Object.assign(e, { pointerId: ++pid, pointerType: 'touch' })
    fireEvent(tile(i), e)
  }
}
const eye = () => screen.getByTestId('mugunghwa-tagger').getAttribute('data-eye')
const posText = (i: number) => screen.getByTestId(`mugunghwa-pos-${i}`).textContent
// 화면에는 '5/40'처럼 목표 칸 수와 함께 나온다
const posOf = (i: number) => (posText(i) ?? '').replace(`/${GOAL}`, '')

// rng 0 → 뒤돌기 1.2초(마지막 0.3초 예고), 돌아보기 0.8초
const begin = (onFinish = vi.fn(), rng = () => 0) => {
  render(<MugunghwaGame order={order} onFinish={onFinish} rng={rng} now={now} />)
  advance(500)
  fireEvent.click(screen.getByRole('button', { name: '시작' }))
  return onFinish
}

test('시작 전에는 눌러도 움직이지 않는다', () => {
  render(<MugunghwaGame order={order} onFinish={() => {}} rng={() => 0} now={now} />)
  expect(screen.getByText('돌아볼 때 누르면 세 칸 뒤로')).toBeTruthy()
  press(0)
  expect(posOf(0)).toBe('0')
})

test('술래는 뒤돌기 → 예고 → 돌아보기 → 뒤돌기를 되풀이한다', () => {
  begin()
  expect(eye()).toBe('away')
  advance(AWAY_MIN_MS - WARN_MS)
  expect(eye()).toBe('warn')
  advance(WARN_MS)
  expect(eye()).toBe('look')
  advance(LOOK_MIN_MS)
  expect(eye()).toBe('away')
})

test('뒤돌아 있을 때 누르면 한 칸, 돌아봤을 때 누르면 세 칸 뒤로', () => {
  begin()
  press(0, 5)
  expect(posOf(0)).toBe('5')
  advance(AWAY_MIN_MS)
  press(0)
  expect(posOf(0)).toBe('2')
  expect(screen.getByText('들킴')).toBeTruthy()
  press(1)
  expect(posOf(1)).toBe('0')
})

test('한 명만 남으면 그 사람이 벌칙, onFinish 1회', () => {
  const onFinish = begin()
  press(0, GOAL)
  expect(posOf(0)).toBe('도착')
  expect(tile(0).getAttribute('aria-disabled')).toBe('true')
  expect(onFinish).not.toHaveBeenCalled()
  press(2, GOAL)
  expect(screen.getByText(`${pieceLabel(order[1])} 마지막까지 남음`)).toBeTruthy()
  advance(END_EFFECT_MS)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[1])
  press(1, 5)
  advance(LIMIT_MS)
  expect(onFinish).toHaveBeenCalledTimes(1)
})

test('60초가 지나면 가장 뒤에 있는 사람이 벌칙', () => {
  const onFinish = begin()
  press(0, 4)
  press(1, 2)
  press(2, 7)
  advance(LIMIT_MS)
  expect(screen.getByText(`${pieceLabel(order[1])} 가장 뒤에 있음`)).toBeTruthy()
  advance(END_EFFECT_MS)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[1])
})

test('언마운트하면 onFinish가 불리지 않는다', () => {
  const onFinish = vi.fn()
  const { unmount } = render(<MugunghwaGame order={order} onFinish={onFinish} rng={() => 0} now={now} />)
  advance(500)
  fireEvent.click(screen.getByRole('button', { name: '시작' }))
  unmount()
  advance(LIMIT_MS * 2)
  expect(onFinish).not.toHaveBeenCalled()
})

test('목표 칸 수가 화면에 보인다', () => {
  begin()
  expect(posText(0)).toBe(`0/${GOAL}`)
  press(0, 3)
  expect(posText(0)).toBe(`3/${GOAL}`)
})

test('뒤돌아 있는 한 구간의 연타만으로는 도착하지 못한다', () => {
  // 초당 9번(사람이 낼 수 있는 빠른 연타)으로 가장 긴 구간(3초)을 다 써도 목표에 못 미친다
  expect(Math.floor((AWAY_MAX_MS / 1000) * 9)).toBeLessThan(GOAL)
})
