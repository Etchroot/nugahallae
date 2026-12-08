import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { CharadesGame } from '../CharadesGame'
import { ROUND_MS, SWAP_LOCK_MS } from '../logic'
import { RECORD_END_MS } from '../../shared/timing'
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

const mount = (onFinish = vi.fn(), people = order) => {
  const r = render(<CharadesGame order={people} onFinish={onFinish} rng={() => 0.5} now={now} />)
  return { onFinish, ...r }
}
const start = () => {
  advance(500)
  fireEvent.click(screen.getByRole('button', { name: '시작' }))
}
const correct = () => {
  advance(SWAP_LOCK_MS)
  fireEvent.click(screen.getByRole('button', { name: '정답' }))
}
const skip = () => {
  advance(SWAP_LOCK_MS)
  fireEvent.click(screen.getByRole('button', { name: '넘기기' }))
}
const word = () => screen.getByTestId('charades-word').textContent
const next = () => {
  advance(500)
  fireEvent.click(screen.getByRole('button', { name: /^(다음 사람|결과 보기)$/ }))
}
/** 한 사람이 k개 맞히고 시간을 다 쓴다 */
const playRound = (k: number) => {
  start()
  for (let i = 0; i < k; i++) correct()
  advance(ROUND_MS)
}

test('시작 전에는 제시어가 보이지 않는다', () => {
  mount()
  expect(screen.getByText('몸짓으로만 설명. 적게 맞히면 벌칙')).toBeTruthy()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[0].animalName)
  expect(screen.queryByTestId('charades-word')).toBeNull()
})

test('정답은 +1과 다음 제시어, 넘기기는 점수 없이 다음 제시어', () => {
  mount()
  start()
  const first = word()
  correct()
  expect(screen.getByText('맞힌 수 1개')).toBeTruthy()
  const second = word()
  expect(second).not.toBe(first)
  skip()
  expect(screen.getByText('맞힌 수 1개')).toBeTruthy()
  expect(word()).not.toBe(second)
})

test('제시어가 바뀐 뒤 0.5초 동안은 버튼이 잠긴다', () => {
  mount()
  start()
  skip()
  const w = word()
  advance(SWAP_LOCK_MS - 50)
  fireEvent.click(screen.getByRole('button', { name: '넘기기' }))
  fireEvent.click(screen.getByRole('button', { name: '정답' }))
  expect(word()).toBe(w)
  expect(screen.getByText('맞힌 수 0개')).toBeTruthy()
  advance(50)
  fireEvent.click(screen.getByRole('button', { name: '정답' }))
  expect(screen.getByText('맞힌 수 1개')).toBeTruthy()
})

test('30초가 끝나면 맞힌 수를 보여 주고 다음 사람으로', () => {
  mount()
  start()
  correct()
  correct()
  advance(ROUND_MS - 2 * SWAP_LOCK_MS - 50)
  expect(screen.queryByTestId('charades-score')).toBeNull()
  advance(50)
  expect(screen.getByTestId('charades-score').textContent).toBe('2개 맞힘')
  expect(screen.queryByRole('button', { name: '정답' })).toBeNull()
  next()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[1].animalName)
  expect(screen.getByRole('button', { name: '시작' })).toBeTruthy()
})

test('사람이 바뀌어도 제시어가 겹치지 않는다', () => {
  mount()
  const seen: (string | null)[] = []
  for (let p = 0; p < 2; p++) {
    start()
    seen.push(word())
    for (let i = 0; i < 4; i++) {
      skip()
      seen.push(word())
    }
    advance(ROUND_MS)
    next()
  }
  expect(new Set(seen).size).toBe(seen.length)
})

test('가장 적게 맞힌 사람이 벌칙, onFinish 1회', () => {
  const { onFinish } = mount()
  playRound(3)
  next()
  playRound(1)
  next()
  playRound(2)
  expect(screen.queryByRole('button', { name: '다음 사람' })).toBeNull()
  next()
  const items = screen.getAllByRole('listitem')
  expect(items[2].textContent).toContain(pieceLabel(order[1]))
  expect(items[2].className).toContain('rg-lose')
  expect(screen.getByRole('status').textContent).toBe(`${pieceLabel(order[1])} 1개로 가장 적게 맞힘`)
  expect(haptic).toHaveBeenCalledTimes(1)
  advance(RECORD_END_MS - 1)
  expect(onFinish).not.toHaveBeenCalled()
  advance(1)
  advance(10000)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[1])
})

test('시간이 끝난 직후의 탭이 다음 사람으로 넘기지 않는다', () => {
  mount()
  start()
  advance(ROUND_MS)
  fireEvent.click(screen.getByRole('button', { name: '다음 사람' }))
  expect(screen.getByTestId('charades-score')).toBeTruthy()
})

test('진행 중 언마운트하면 타이머가 정리된다', () => {
  const { onFinish, unmount } = mount()
  start()
  advance(1000)
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  advance(60000)
  expect(onFinish).not.toHaveBeenCalled()
})
