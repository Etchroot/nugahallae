import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { PairsGame } from '../PairsGame'
import { MISMATCH_MS, makeDeck } from '../logic'
import { END_EFFECT_MS } from '../../shared/timing'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))

const seeded = (s: number) => () => {
  s = (s * 1664525 + 1013904223) % 4294967296
  return s / 4294967296
}
const order = drawPieces(3, () => 0.5)
const deck = makeDeck(seeded(11))

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

const advance = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })
const card = (i: number) => screen.getByTestId(`pairs-card-${i}`)
const flip = (i: number) => fireEvent.pointerDown(card(i))
const left = new Set<number>()
const matchOne = () => {
  const a = [...left][0]
  const b = [...left].find((i) => i !== a && deck[i] === deck[a])!
  flip(a)
  flip(b)
  left.delete(a)
  left.delete(b)
}
const missOne = () => {
  const a = [...left][0]
  const b = [...left].find((i) => deck[i] !== deck[a])!
  flip(a)
  flip(b)
  advance(MISMATCH_MS)
}
const mount = (onFinish = vi.fn()) => {
  left.clear()
  deck.forEach((_, i) => left.add(i))
  const view = render(<PairsGame order={order} onFinish={onFinish} rng={seeded(11)} />)
  return { onFinish, ...view }
}

test('규칙 띠·차례·점수 칩·카드 16장', () => {
  mount()
  expect(screen.getByText('같은 그림 찾기 가장 적으면 벌칙')).toBeTruthy()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[0].animalName)
  expect(screen.getAllByRole('button')).toHaveLength(16)
  expect(screen.getByLabelText(`${pieceLabel(order[1])} 0쌍`)).toBeTruthy()
})

test('다르면 0.9초 뒤 덮이고 다음 사람, 그동안 다른 카드는 안 뒤집힌다', () => {
  mount()
  const b = deck.findIndex((f) => f !== deck[0])
  flip(0)
  flip(b)
  expect(card(0).textContent).not.toBe('')
  const other = deck.findIndex((_, i) => i !== 0 && i !== b)
  flip(other)
  expect(card(other).textContent).toBe('')
  advance(MISMATCH_MS - 1)
  expect(screen.getByTestId('turn-label').textContent).toContain(order[0].animalName)
  advance(1)
  expect(card(0).textContent).toBe('')
  expect(screen.getByTestId('turn-label').textContent).toContain(order[1].animalName)
})

test('같으면 점수를 얻고 한 번 더', () => {
  mount()
  matchOne()
  expect(screen.getByTestId('pairs-score-0').textContent).toContain('1')
  expect(screen.getByTestId('turn-label').textContent).toContain(order[0].animalName)
})

test('끝까지: 가장 적게 맞춘 사람이 onFinish로 한 번', () => {
  const { onFinish } = mount()
  missOne() // 0번 → 1번
  matchOne()
  missOne() // 1번(1쌍) → 2번
  matchOne()
  matchOne()
  missOne() // 2번(2쌍) → 0번
  for (let k = 0; k < 5; k++) matchOne() // 0번 5쌍
  expect(screen.getByRole('status').textContent).toBe(`${pieceLabel(order[1])}\n1쌍, 가장 적음`)
  advance(END_EFFECT_MS - 1)
  expect(onFinish).not.toHaveBeenCalled()
  advance(1)
  advance(5000)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[1])
})

test('동점이면 동점 표시, 한 쌍도 없으면 문구가 다르다', () => {
  mount()
  for (let k = 0; k < 8; k++) matchOne()
  expect(screen.getByRole('status').textContent).toMatch(/한 쌍도 못 찾음 \(동점자 중 랜덤\)$/)
})

test('다시 덮이기 전에 언마운트하면 타이머가 남지 않는다', () => {
  const { onFinish, unmount } = mount()
  const b = deck.findIndex((f) => f !== deck[0])
  flip(0)
  flip(b)
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  advance(5000)
  expect(onFinish).not.toHaveBeenCalled()
})
