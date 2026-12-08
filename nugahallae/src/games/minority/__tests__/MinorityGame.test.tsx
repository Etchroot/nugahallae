import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { MinorityGame } from '../MinorityGame'
import { QUESTIONS, REVEAL_MS } from '../logic'
import type { Side } from '../logic'
import { END_EFFECT_MS } from '../../shared/timing'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))

const five = drawPieces(5, () => 0.5)
const three = five.slice(0, 3)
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
/** rng가 0이면 질문은 QUESTIONS[round] 순서로 나온다 */
const pickAll = (round: number, sides: Side[]) => {
  for (const side of sides) {
    tap('준비 완료')
    tap(QUESTIONS[round][side])
  }
}

test('고르면 다음 사람의 넘겨받기 화면으로 가고 선택은 보이지 않는다', () => {
  render(<MinorityGame order={three} onFinish={() => {}} rng={() => 0} now={now} />)
  expect(screen.getByText('적은 쪽에 혼자 남으면 벌칙')).toBeTruthy()
  tap('준비 완료')
  tap(QUESTIONS[0][0])
  expect(screen.getByTestId('turn-label').textContent).toContain(`${three[1].animalName} 에게 폰 넘기기`)
  expect(screen.queryByTestId('minority-board')).toBeNull()
  expect(screen.queryByRole('button', { name: QUESTIONS[0][0] })).toBeNull()
})

test('적은 쪽이 한 명이면 그 사람이 벌칙, onFinish 1회', () => {
  const onFinish = vi.fn()
  render(<MinorityGame order={three} onFinish={onFinish} rng={() => 0} now={now} />)
  pickAll(0, [0, 1, 0])
  expect(screen.getByText('적은 쪽 한 명')).toBeTruthy()
  expect(screen.queryByRole('button', { name: '다음 판' })).toBeNull()
  advance(REVEAL_MS)
  expect(screen.getByRole('status').textContent).toBe(`${pieceLabel(three[1])} 혼자 적은 쪽`)
  advance(END_EFFECT_MS)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(three[1])
  advance(10000)
  expect(onFinish).toHaveBeenCalledTimes(1)
})

test('모두 한쪽이면 새 질문으로 다시', () => {
  const onFinish = vi.fn()
  render(<MinorityGame order={three} onFinish={onFinish} rng={() => 0} now={now} />)
  pickAll(0, [1, 1, 1])
  expect(screen.getByText('모두 같은 쪽, 다시 선택')).toBeTruthy()
  advance(5000)
  expect(onFinish).not.toHaveBeenCalled()
  tap('다음 판')
  pickAll(1, [1, 1, 0])
  advance(REVEAL_MS + END_EFFECT_MS)
  expect(onFinish).toHaveBeenCalledWith(three[2])
})

test('두 명이 남으면 마지막 판: 벌칙 카드를 고르면 고른 사람', () => {
  const onFinish = vi.fn()
  // rng 0 → 벌칙은 카드 1
  render(<MinorityGame order={five} onFinish={onFinish} rng={() => 0} now={now} />)
  pickAll(0, [1, 0, 1, 0, 1])
  expect(screen.getByText('적은 쪽 2명만 남음')).toBeTruthy()
  tap('마지막 판')
  expect(screen.getByTestId('turn-label').textContent).toContain(`${five[1].animalName} 카드 한 장 선택`)
  tap('카드 1')
  expect(screen.getByRole('status').textContent).toBe(`${pieceLabel(five[1])} 벌칙 카드 선택`)
  advance(END_EFFECT_MS)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(five[1])
})

test('마지막 판: 통과 카드를 고르면 다른 사람이 벌칙', () => {
  const onFinish = vi.fn()
  render(<MinorityGame order={five} onFinish={onFinish} rng={() => 0} now={now} />)
  pickAll(0, [1, 0, 1, 0, 1])
  tap('마지막 판')
  tap('카드 2')
  advance(END_EFFECT_MS)
  expect(onFinish).toHaveBeenCalledWith(five[3])
})

test('세 명이 남으면 남은 사람끼리 다음 판', () => {
  const seven = drawPieces(7, () => 0.5)
  render(<MinorityGame order={seven} onFinish={() => {}} rng={() => 0} now={now} />)
  pickAll(0, [0, 0, 0, 1, 1, 1, 1])
  tap('다음 판')
  expect(screen.getByText('남은 3명만 선택')).toBeTruthy()
  expect(screen.getByTestId('turn-label').textContent).toContain(seven[0].animalName)
})
