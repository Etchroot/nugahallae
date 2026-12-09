import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { UniqGame } from '../UniqGame'
import { RETRY_MS, REVEAL_MS } from '../logic'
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
const tap = (name: string) => {
  advance(500)
  fireEvent.click(screen.getByRole('button', { name }))
}
const pickAll = (nums: number[]) => {
  for (const num of nums) {
    tap('준비 완료')
    tap(String(num))
  }
}

test('폰을 넘겨받는 화면에서 시작하고, 고르면 다음 사람의 넘겨받기 화면으로 간다', () => {
  render(<UniqGame order={order} onFinish={() => {}} now={now} />)
  expect(screen.getByText('혼자 고른 가장 작은 수가 벌칙')).toBeTruthy()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[0].animalName)
  expect(screen.queryByRole('button', { name: '3' })).toBeNull()
  tap('준비 완료')
  tap('3')
  expect(screen.getByTestId('turn-label').textContent).toContain(order[1].animalName)
  expect(screen.queryByRole('button', { name: '3' })).toBeNull()
  expect(screen.queryByTestId('uniq-table')).toBeNull()
})

test('준비 버튼 더블탭이 숫자를 고르지 않는다', () => {
  render(<UniqGame order={order} onFinish={() => {}} now={now} />)
  tap('준비 완료')
  fireEvent.click(screen.getByRole('button', { name: '3' }))
  expect(screen.getByRole('button', { name: '3' })).toBeTruthy()
})

test('공개 표를 먼저 보여 주고 알림 뒤 onFinish 1회', () => {
  const onFinish = vi.fn()
  render(<UniqGame order={order} onFinish={onFinish} now={now} />)
  pickAll([2, 2, 4])
  expect(screen.getByTestId('uniq-table')).toBeTruthy()
  expect(screen.queryByRole('status')).toBeNull()
  advance(REVEAL_MS - 1)
  expect(screen.queryByRole('status')).toBeNull()
  advance(1)
  expect(screen.getByRole('status').textContent).toBe(`${pieceLabel(order[2])}
혼자 고른 가장 작은 수 4`)
  // 알림은 표 아래(무대의 겹침 카드가 아님)에 나와 표를 가리지 않는다
  expect(screen.getByRole('status').className).toBe('uniq-result')
  expect(screen.getByTestId('uniq-table')).toBeTruthy()
  expect(onFinish).not.toHaveBeenCalled()
  advance(END_EFFECT_MS)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[2])
  advance(10000)
  expect(onFinish).toHaveBeenCalledTimes(1)
})

test('공개 표는 2초 이상 보인다', () => {
  expect(REVEAL_MS).toBeGreaterThanOrEqual(2000)
})

test('모두 겹치면 다시 한 판', () => {
  const onFinish = vi.fn()
  render(<UniqGame order={order} onFinish={onFinish} now={now} />)
  pickAll([5, 5, 5])
  expect(screen.getByText('모두 겹침. 다시 선택')).toBeTruthy()
  advance(RETRY_MS)
  expect(screen.getByText('모두 겹침. 다시 선택')).toBeTruthy()
  expect(onFinish).not.toHaveBeenCalled()
  pickAll([1, 3, 3])
  advance(REVEAL_MS + END_EFFECT_MS)
  expect(onFinish).toHaveBeenCalledWith(order[0])
})

test('언마운트하면 onFinish가 불리지 않는다', () => {
  const onFinish = vi.fn()
  const { unmount } = render(<UniqGame order={order} onFinish={onFinish} now={now} />)
  pickAll([1, 2, 3])
  unmount()
  advance(10000)
  expect(onFinish).not.toHaveBeenCalled()
})
