import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { CoinGame, FLIP_MS, REVEAL_MS } from '../CoinGame'
import { END_EFFECT_MS } from '../../shared/timing'
import { haptic } from '../../../platform/sdk'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))
vi.mock('../../../platform/sound', () => ({ playSfx: vi.fn() }))

const order = drawPieces(3, () => 0.5)
let value = 0.9
const rng = () => value

beforeEach(() => {
  vi.useFakeTimers()
  vi.mocked(haptic).mockClear()
  value = 0.9
})
afterEach(() => vi.useRealTimers())

const advance = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })
const button = () => screen.getByRole('button', { name: '던지기' }) as HTMLButtonElement
/** v < 0.5 앞면, 아니면 뒷면 */
const flip = (v: number) => {
  value = v
  fireEvent.click(button())
  advance(FLIP_MS)
}
const turn = () => screen.getByTestId('turn-label').textContent

test('규칙 띠·차례·버튼·사람 칩이 보인다', () => {
  render(<CoinGame order={order} onFinish={() => {}} rng={rng} />)
  expect(screen.getByText('뒷면이면 남기 끝까지 남으면 벌칙')).toBeTruthy()
  expect(turn()).toContain(order[0].animalName)
  expect(screen.getAllByRole('listitem')).toHaveLength(3)
})

test('뒤집히는 0.6초 동안은 결과가 안 보이고 버튼이 잠긴다', () => {
  render(<CoinGame order={order} onFinish={() => {}} rng={rng} />)
  fireEvent.click(button())
  expect(button().disabled).toBe(true)
  expect(screen.getByTestId('coin-disc').className).toContain('coin-spin')
  fireEvent.click(button())
  advance(FLIP_MS - 1)
  expect(turn()).toContain(order[0].animalName)
  advance(1)
  expect(screen.getByTestId('coin-disc').textContent).toBe('뒤')
  expect(screen.getByText(`${pieceLabel(order[0])} 뒷면`)).toBeTruthy()
  expect(turn()).toContain(order[1].animalName)
  expect(button().disabled).toBe(false)
})

test('뒷면만 남고, 혼자 남은 사람이 onFinish로 한 번 불린다', () => {
  const onFinish = vi.fn()
  render(<CoinGame order={order} onFinish={onFinish} rng={rng} />)
  flip(0.9)
  flip(0.1)
  flip(0.9)
  expect(screen.getByText('뒷면 2명만 남아 다시 던지기')).toBeTruthy()
  expect(screen.getByLabelText(`${pieceLabel(order[1])} 빠짐`)).toBeTruthy()
  expect(turn()).toContain(order[0].animalName)
  flip(0.1)
  expect(turn()).toContain(order[2].animalName)
  flip(0.9)
  // 마지막 동전 면을 먼저 보여 주고, 그 뒤에 알림이 뜬다
  expect(screen.getByTestId('coin-disc').textContent).toBe('뒤')
  expect(screen.getByText(`${pieceLabel(order[2])} 뒷면`)).toBeTruthy()
  expect(button().disabled).toBe(true)
  advance(REVEAL_MS - 1)
  expect(haptic).not.toHaveBeenCalled()
  advance(1)
  expect(screen.getByText(`${pieceLabel(order[2])} 끝까지 남음`)).toBeTruthy()
  expect(haptic).toHaveBeenCalledTimes(1)
  fireEvent.click(button())
  advance(END_EFFECT_MS - 1)
  expect(onFinish).not.toHaveBeenCalled()
  advance(1)
  advance(5000)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[2])
})

test('모두 앞면이면 같은 사람들이 다시 던진다', () => {
  render(<CoinGame order={order} onFinish={() => {}} rng={rng} />)
  flip(0.1)
  flip(0.1)
  flip(0.1)
  expect(screen.getByText('모두 앞면, 그대로 다시 던지기')).toBeTruthy()
  expect(screen.queryByLabelText(/빠짐$/)).toBeNull()
  expect(turn()).toContain(order[0].animalName)
})

test('남은 사람이 모두 뒷면이면 아무도 빠지지 않았다고 알린다', () => {
  render(<CoinGame order={order} onFinish={() => {}} rng={rng} />)
  flip(0.9)
  flip(0.9)
  flip(0.9)
  expect(screen.getByText('모두 뒷면, 그대로 다시 던지기')).toBeTruthy()
  expect(screen.queryByLabelText(/빠짐$/)).toBeNull()
})

test('마지막 면을 보여 주는 도중 언마운트하면 onFinish가 불리지 않는다', () => {
  const onFinish = vi.fn()
  const { unmount } = render(<CoinGame order={order} onFinish={onFinish} rng={rng} />)
  flip(0.9)
  flip(0.1)
  flip(0.1)
  advance(REVEAL_MS - 1)
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  advance(5000)
  expect(onFinish).not.toHaveBeenCalled()
})

test('뒤집히는 도중 언마운트하면 타이머가 남지 않는다', () => {
  const onFinish = vi.fn()
  const { unmount } = render(<CoinGame order={order} onFinish={onFinish} rng={rng} />)
  fireEvent.click(button())
  advance(200)
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  advance(5000)
  expect(onFinish).not.toHaveBeenCalled()
})
