import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { YutGame } from '../YutGame'
import { RECORD_END_MS } from '../../shared/timing'
import { haptic } from '../../../platform/sdk'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))
vi.mock('../../../platform/sound', () => ({ playSfx: vi.fn() }))

const order = drawPieces(3, () => 0.5)
let clock = 0
const now = () => clock
let value = 0.9
const rng = () => value

beforeEach(() => {
  vi.useFakeTimers()
  vi.mocked(haptic).mockClear()
  clock = 0
  value = 0.9
})
afterEach(() => vi.useRealTimers())

const advance = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })
const toss = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: /^던지기/ }))
}
const next = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: /^(다음 사람|결과 보기)$/ }))
}
const mount = (onFinish = vi.fn()) => {
  render(<YutGame order={order} onFinish={onFinish} rng={rng} now={now} />)
  return onFinish
}

test('규칙 띠·차례·던지기 버튼과 윷가락 4개가 보인다', () => {
  mount()
  expect(screen.getByText('세 번 던져 합이 가장 낮으면 벌칙')).toBeTruthy()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[0].animalName)
  expect(screen.getByRole('button', { name: '던지기 (1/3)' })).toBeTruthy()
  expect(screen.getAllByTestId('yut-stick')).toHaveLength(4)
})

test('던지면 이름과 점수가 보이고 세 번 뒤에는 다음 사람 버튼만 남는다', () => {
  mount()
  toss() // 모두 등 → 모 5점
  expect(screen.getByTestId('yut-result').textContent).toBe('모 5점')
  expect(screen.getByRole('button', { name: '던지기 (2/3)' })).toBeTruthy()
  value = 0.1 // 모두 배 → 윷 4점
  toss()
  expect(screen.getByTestId('yut-result').textContent).toBe('윷 4점')
  expect(screen.getAllByTestId('yut-stick').every((el) => el.dataset.face === 'flat')).toBe(true)
  toss()
  expect(screen.getByText('모 · 윷 · 윷 · 합 13점')).toBeTruthy()
  expect(screen.queryByRole('button', { name: /^던지기/ })).toBeNull()
  expect(screen.getByRole('button', { name: '다음 사람' })).toBeTruthy()
})

test('연타(400ms 안)는 한 번만 던져진다', () => {
  mount()
  toss()
  clock += 100
  fireEvent.click(screen.getByRole('button', { name: /^던지기/ }))
  expect(screen.getByRole('button', { name: '던지기 (2/3)' })).toBeTruthy()
})

test('합이 가장 낮은 사람이 onFinish로 한 번 불린다', () => {
  const onFinish = mount()
  const person = (v: number) => {
    value = v
    toss()
    toss()
    toss()
    next()
  }
  person(0.9) // 15점
  expect(screen.getByTestId('turn-label').textContent).toContain(order[1].animalName)
  person(0.1) // 12점
  value = 0.9
  toss()
  toss()
  toss()
  expect(screen.getByRole('button', { name: '결과 보기' })).toBeTruthy()
  next()
  const items = screen.getAllByRole('listitem')
  expect(items[2].textContent).toContain(pieceLabel(order[1]))
  expect(items[2].className).toContain('rg-lose')
  expect(screen.getByText(`${pieceLabel(order[1])} 합 12점으로 가장 낮음`)).toBeTruthy()
  expect(haptic).toHaveBeenCalledTimes(1)
  advance(RECORD_END_MS - 1)
  expect(onFinish).not.toHaveBeenCalled()
  advance(1)
  advance(5000)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[1])
})

test('결과 연출 도중 언마운트하면 onFinish를 부르지 않는다', () => {
  const onFinish = vi.fn()
  const two = drawPieces(2, () => 0.5)
  const { unmount } = render(<YutGame order={two} onFinish={onFinish} rng={rng} now={now} />)
  for (let p = 0; p < 2; p++) {
    toss()
    toss()
    toss()
    next()
  }
  advance(RECORD_END_MS - 1)
  unmount()
  advance(5000)
  expect(onFinish).not.toHaveBeenCalled()
  expect(vi.getTimerCount()).toBe(0)
})
