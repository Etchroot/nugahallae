import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces } from '../../../domain/pieces'
import { DotsGame } from '../DotsGame'
import { GAP_MS, SHOW_MS, makeRounds } from '../logic'
import { RECORD_END_MS } from '../../shared/timing'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))

const order = drawPieces(2, () => 0.5)
// rng=0.5 → 구간마다 가운데 값(16·26·36)이 섞인 순서로 나온다
const COUNTS = makeRounds(() => 0.5).map((r) => r.count)
const COUNT = COUNTS[0]
let clock = 0
const now = () => clock

beforeEach(() => {
  vi.useFakeTimers()
  clock = 0
})
afterEach(() => {
  vi.useRealTimers()
  setVisibility('visible')
})

function setVisibility(v: 'visible' | 'hidden') {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v })
}

const advance = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })
const tap = (name: string | RegExp) => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name }))
}
const press = (name: string, times = 1) => {
  for (let i = 0; i < times; i++) fireEvent.click(screen.getByRole('button', { name }))
}
/** 20에서 시작해 n으로 맞춘다 */
const setGuess = (n: number) => {
  if (n >= 20) {
    press('5 늘리기', Math.floor((n - 20) / 5))
    press('1 늘리기', (n - 20) % 5)
  } else {
    press('5 줄이기', Math.floor((20 - n) / 5))
    press('1 줄이기', (20 - n) % 5)
  }
}
const playTurn = (answers: number[]) => {
  tap('시작')
  answers.forEach((a, i) => {
    advance(SHOW_MS)
    setGuess(a)
    tap('확정')
    if (i < answers.length - 1) advance(GAP_MS)
  })
}

test('점은 1.2초만 보이고, 사라진 뒤에 답을 정한다', () => {
  render(<DotsGame order={order} onFinish={vi.fn()} rng={() => 0.5} now={now} />)
  expect([...COUNTS].sort()).toEqual([16, 26, 36])
  expect(screen.queryAllByTestId('dots-dot')).toHaveLength(0)
  tap('시작')
  expect(screen.getAllByTestId('dots-dot')).toHaveLength(COUNT)
  expect(screen.queryByRole('button', { name: '확정' })).toBeNull()
  advance(SHOW_MS - 1)
  expect(screen.getAllByTestId('dots-dot')).toHaveLength(COUNT)
  advance(1)
  expect(screen.queryAllByTestId('dots-dot')).toHaveLength(0)
  expect(screen.getByTestId('dots-guess').textContent).toBe('20개')
})

test('버튼으로 1씩, 5씩 바꾸고 0 아래로는 내려가지 않는다', () => {
  render(<DotsGame order={order} onFinish={vi.fn()} rng={() => 0.5} now={now} />)
  tap('시작')
  advance(SHOW_MS)
  press('5 늘리기')
  press('1 늘리기', 2)
  expect(screen.getByTestId('dots-guess').textContent).toBe('27개')
  press('1 줄이기')
  press('5 줄이기', 9)
  expect(screen.getByTestId('dots-guess').textContent).toBe('0개')
})

test('정한 뒤에도 정답은 결과 화면 전까지 보이지 않는다', () => {
  render(<DotsGame order={order} onFinish={vi.fn()} rng={() => 0.5} now={now} />)
  playTurn([21, 22, 23])
  expect(screen.getByText('21 · 22 · 23')).toBeTruthy()
  for (const c of COUNTS) expect(document.body.textContent).not.toContain(String(c))
})

test('끝까지 하면 오차 합 가장 큰 사람으로 onFinish가 한 번 불린다', () => {
  const onFinish = vi.fn()
  render(<DotsGame order={order} onFinish={onFinish} rng={() => 0.5} now={now} />)
  playTurn([COUNTS[0], COUNTS[1], COUNTS[2] + 1]) // 오차 1
  tap('다음 사람')
  expect(screen.getByTestId('turn-label').textContent).toContain(order[1].animalName)
  playTurn([COUNTS[0] + 4, COUNTS[1] + 6, COUNTS[2]]) // 오차 10
  tap('결과 보기')
  const items = screen.getAllByRole('listitem')
  expect(items[1].textContent).toContain(order[1].animalName)
  expect(items[0].textContent).toContain('오차 합 1 (0 · 0 · 1)')
  expect(items[1].textContent).toContain('오차 합 10 (4 · 6 · 0)')
  advance(RECORD_END_MS - 1)
  expect(onFinish).not.toHaveBeenCalled()
  advance(5000)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[1])
})

test('문제는 사람마다 새로 낸다', () => {
  // 첫 사람은 구간의 맨 아래 값, 둘째 사람은 맨 위 값이 나오게 한다
  let value = 0
  render(<DotsGame order={order} onFinish={vi.fn()} rng={() => value} now={now} />)
  const first = makeRounds(() => 0).map((r) => r.count)
  tap('시작')
  expect(screen.getAllByTestId('dots-dot')).toHaveLength(first[0])
  advance(SHOW_MS)
  tap('확정')
  advance(GAP_MS + SHOW_MS)
  tap('확정')
  advance(GAP_MS + SHOW_MS)
  tap('확정')
  value = 0.99
  tap('다음 사람')
  const second = makeRounds(() => 0.99).map((r) => r.count)
  tap('시작')
  expect(screen.getAllByTestId('dots-dot')).toHaveLength(second[0])
  expect(second[0]).not.toBe(first[0])
})

test('점이 보이는 동안 화면이 가려지면 같은 문제를 다시 본다', () => {
  render(<DotsGame order={order} onFinish={vi.fn()} rng={() => 0.5} now={now} />)
  tap('시작')
  advance(400)
  setVisibility('hidden')
  act(() => { document.dispatchEvent(new Event('visibilitychange')) })
  setVisibility('visible')
  expect(screen.getByText('다시 하기')).toBeTruthy()
  advance(5000)
  expect(screen.queryByRole('button', { name: '확정' })).toBeNull()
  tap('시작')
  expect(screen.getAllByTestId('dots-dot')).toHaveLength(COUNT)
})

test('진행 중 언마운트하면 타이머가 남지 않는다', () => {
  const onFinish = vi.fn()
  const { unmount } = render(<DotsGame order={order} onFinish={onFinish} rng={() => 0.5} now={now} />)
  tap('시작')
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  expect(onFinish).not.toHaveBeenCalled()
})
