import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { InflateGame } from '../InflateGame'
import { RECORD_END_MS } from '../../shared/timing'
import { haptic } from '../../../platform/sdk'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))
vi.mock('../../../platform/sound', () => ({ playSfx: vi.fn() }))

const order = drawPieces(3, () => 0.5)
// rng 0.5 → 목표 지름 0.625, 목표까지 2500ms (1ms에 0.000202)
const rng = () => 0.5
let clock = 0
const now = () => clock

beforeEach(() => {
  vi.useFakeTimers()
  vi.mocked(haptic).mockClear()
  clock = 0
})
afterEach(() => vi.useRealTimers())

const advance = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })
const holdBtn = () => screen.getByRole('button', { name: '꾹 누르기' })
const hold = (ms: number) => {
  clock += 500
  fireEvent.pointerDown(holdBtn())
  clock += ms
  advance(16)
  fireEvent.pointerUp(window)
}
const next = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: /^(다음 사람|결과 보기)$/ }))
}
const mount = (onFinish = vi.fn()) => {
  const view = render(<InflateGame order={order} onFinish={onFinish} rng={rng} now={now} />)
  return { onFinish, ...view }
}
const size = () => Number(screen.getByTestId('inflate-balloon').dataset.size)

test('규칙 띠·차례·목표 테두리·누르는 버튼이 보인다', () => {
  mount()
  expect(screen.getByText('테두리만큼 불기. 가장 다르면 벌칙')).toBeTruthy()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[0].animalName)
  expect(screen.getByTestId('inflate-target').style.width).toBe('62.5%')
  expect(size()).toBeCloseTo(0.12)
  expect(holdBtn()).toBeTruthy()
})

test('누르는 동안 주입한 시간에 맞춰 커지고, 떼면 그 크기로 확정된다', () => {
  mount()
  clock += 500
  fireEvent.pointerDown(holdBtn())
  clock += 1250
  advance(16)
  expect(size()).toBeCloseTo(0.3725, 3)
  clock += 1250
  fireEvent.pointerUp(window)
  expect(size()).toBeCloseTo(0.625, 3)
  expect(screen.getByText('딱 맞음')).toBeTruthy()
  expect(screen.queryByRole('button', { name: '꾹 누르기' })).toBeNull()
  // 확정 뒤에는 더 커지지 않는다
  clock += 2000
  advance(100)
  expect(size()).toBeCloseTo(0.625, 3)
  expect(vi.getTimerCount()).toBe(0)
})

test('목표를 넘겨도 계속 커지고, 한계에 닿으면 저절로 멈춘다', () => {
  mount()
  clock += 500
  fireEvent.pointerDown(holdBtn())
  clock += 3000
  advance(16)
  expect(size()).toBeGreaterThan(0.625)
  clock += 20000
  advance(16)
  expect(size()).toBe(1)
  expect(screen.getByText('60.0% 큼')).toBeTruthy()
  expect(screen.getByRole('button', { name: '다음 사람' })).toBeTruthy()
})

test('다음 사람 직후의 연타로 바로 불기 시작하지 않는다', () => {
  mount()
  hold(2500)
  next()
  clock += 100
  fireEvent.pointerDown(holdBtn())
  fireEvent.pointerUp(window)
  expect(holdBtn()).toBeTruthy()
  expect(screen.getByText('꾹 눌렀다가 테두리에서 떼기')).toBeTruthy()
})

test('차이가 가장 큰 사람이 onFinish로 한 번 불린다', () => {
  const { onFinish } = mount()
  hold(2500) // 딱 맞음
  next()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[1].animalName)
  expect(size()).toBeCloseTo(0.12)
  hold(1250) // 0.3725 → 40.4% 작음
  expect(screen.getByText('40.4% 작음')).toBeTruthy()
  next()
  hold(2800) // 0.6856 → 9.7% 큼
  expect(screen.getByText('9.7% 큼')).toBeTruthy()
  expect(screen.getByRole('button', { name: '결과 보기' })).toBeTruthy()
  next()
  const items = screen.getAllByRole('listitem')
  expect(items[2].textContent).toContain(pieceLabel(order[1]))
  expect(screen.getByText(`${pieceLabel(order[1])} 테두리와 40.4% 다름`)).toBeTruthy()
  expect(haptic).toHaveBeenCalledTimes(1)
  advance(RECORD_END_MS - 1)
  expect(onFinish).not.toHaveBeenCalled()
  advance(1)
  advance(5000)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[1])
})

test('누르는 도중 언마운트하면 타이머와 리스너가 남지 않는다', () => {
  const { onFinish, unmount } = mount()
  clock += 500
  fireEvent.pointerDown(holdBtn())
  advance(300)
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  fireEvent.pointerUp(window)
  advance(5000)
  expect(onFinish).not.toHaveBeenCalled()
})
