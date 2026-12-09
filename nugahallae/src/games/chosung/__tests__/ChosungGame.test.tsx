import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { ChosungGame } from '../ChosungGame'
import { PAIRS } from '../logic'
import { END_EFFECT_MS } from '../../shared/timing'
import { haptic } from '../../../platform/sdk'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))

const order = drawPieces(3, () => 0.5)
let clock = 0
const now = () => clock
const advance = (ms: number) =>
  act(() => {
    clock += ms
    vi.advanceTimersByTime(ms)
  })

beforeEach(() => {
  vi.useFakeTimers()
  vi.mocked(haptic).mockClear()
  clock = 10000
})
afterEach(() => vi.useRealTimers())

const mount = (onFinish = vi.fn()) => {
  const r = render(<ChosungGame order={order} onFinish={onFinish} rng={() => 0} now={now} />)
  return { onFinish, ...r }
}
const start = () => fireEvent.click(screen.getByRole('button', { name: '시작' }))
const say = () => fireEvent.click(screen.getByRole('button', { name: '말했음 · 다음 사람' }))
const turnText = () => screen.getByTestId('turn-label').textContent

test('규칙 띠, 초성, 시작 버튼이 보이고 초성을 바꿀 수 있다', () => {
  mount()
  expect(screen.getByText('초성에 맞는 두 글자 낱말 말하기 못 말하면 벌칙')).toBeTruthy()
  expect(screen.getByTestId('chosung-pair').textContent).toBe(PAIRS[0])
  fireEvent.click(screen.getByRole('button', { name: '초성 바꾸기' }))
  expect(screen.getByTestId('chosung-pair').textContent).toBe(PAIRS[1])
  expect(screen.getByTestId('turn-label').textContent).toContain(`${order[0].animalName}부터 시작`)
  expect(screen.getByText('첫 제한 시간 8초 · 바퀴마다 1초 단축')).toBeTruthy()
  start()
  expect(screen.queryByRole('button', { name: '초성 바꾸기' })).toBeNull()
  // 말한 뒤 누르는 버튼은 빨간 경고색이 아니다
  expect(screen.getByRole('button', { name: '말했음 · 다음 사람' }).className).not.toContain('rg-danger')
  expect(screen.getByText(/말하면 누르기/)).toBeTruthy()
})

test('8초 안에 말하지 못하면 그 사람이 벌칙, onFinish 1회', () => {
  const { onFinish } = mount()
  start()
  advance(7999)
  expect(screen.queryByRole('status')).toBeNull()
  advance(1)
  expect(screen.getByRole('status').textContent).toBe(`${pieceLabel(order[0])}
시간 초과`)
  expect(haptic).toHaveBeenCalledTimes(1)
  advance(END_EFFECT_MS - 1)
  expect(onFinish).not.toHaveBeenCalled()
  advance(1)
  advance(20000)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[0])
})

test('말했어요를 누르면 다음 사람으로 넘어가고 시간이 다시 찬다', () => {
  mount()
  start()
  advance(5000)
  say()
  expect(turnText()).toContain(order[1].animalName)
  expect(screen.getByTestId('chosung-fill').style.width).toBe('100%')
  advance(7950)
  expect(screen.queryByRole('status')).toBeNull()
})

test('한 바퀴 돌면 제한 시간이 7초로 줄어든다', () => {
  const { onFinish } = mount()
  start()
  for (let k = 0; k < 3; k++) {
    advance(500)
    say()
  }
  expect(turnText()).toContain(order[0].animalName)
  expect(screen.getByText(/제한 시간 7초/)).toBeTruthy()
  advance(6950)
  expect(screen.queryByRole('status')).toBeNull()
  advance(50)
  expect(screen.getByRole('status').textContent).toContain(pieceLabel(order[0]))
  advance(END_EFFECT_MS)
  expect(onFinish).toHaveBeenCalledWith(order[0])
})

test('틀린 말이에요를 누르면 지금 차례인 사람이 벌칙', () => {
  const { onFinish } = mount()
  start()
  advance(500)
  say()
  advance(500)
  fireEvent.click(screen.getByRole('button', { name: '틀린 말' }))
  expect(screen.getByRole('status').textContent).toBe(`${pieceLabel(order[1])}
틀린 말`)
  advance(500)
  say()
  advance(END_EFFECT_MS)
  advance(20000)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[1])
})

test('시작 직후의 더블탭은 차례를 넘기지 않는다', () => {
  mount()
  start()
  say()
  expect(turnText()).toContain(order[0].animalName)
})

test('시간이 이미 다 됐으면 틱 전에 눌러도 넘어가지 않는다', () => {
  mount()
  start()
  act(() => {
    clock += 9000
  })
  say()
  expect(screen.getByRole('status').textContent).toContain(pieceLabel(order[0]))
})

test('진행 중 언마운트하면 타이머가 정리된다', () => {
  const { onFinish, unmount } = mount()
  start()
  advance(1000)
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  advance(20000)
  expect(onFinish).not.toHaveBeenCalled()
})
