import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { FiveSecGame } from '../FiveSecGame'
import { END_EFFECT_MS } from '../../shared/timing'
import { haptic } from '../../../platform/sdk'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))

const order = drawPieces(2, () => 0.5)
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
  const r = render(<FiveSecGame order={order} onFinish={onFinish} rng={() => 0.5} now={now} />)
  return { onFinish, ...r }
}
/** 한 차례: 시작 → 제한 시간 → 판정 */
const turn = (success: boolean, limit = 5000) => {
  advance(500)
  fireEvent.click(screen.getByRole('button', { name: '시작' }))
  advance(limit)
  advance(500)
  fireEvent.click(screen.getByRole('button', { name: success ? '성공' : '실패' }))
}
const who = () => screen.getByTestId('turn-label').textContent
const marksOf = (i: number, k: number) => screen.getByRole('img', { name: `${pieceLabel(order[i])} 실패 ${k}번` })

test('주제는 시작을 눌러야 보이고, 5초가 끝나야 판정 버튼이 나온다', () => {
  mount()
  expect(screen.getByText('시간 안에 세 가지 말하기 실패 2번이면 벌칙')).toBeTruthy()
  expect(screen.getByTestId('fivesec-topic').textContent).toBe('주제 가림')
  expect(marksOf(0, 0)).toBeTruthy()
  expect(marksOf(1, 0)).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: '시작' }))
  expect(screen.getByTestId('fivesec-topic').textContent).toMatch(/ 세 가지$/)
  advance(4950)
  expect(screen.queryByRole('button', { name: '성공' })).toBeNull()
  advance(50)
  expect(screen.getByRole('button', { name: '성공' })).toBeTruthy()
  expect(screen.getByRole('button', { name: '실패' })).toBeTruthy()
})

test('성공하면 표시 없이 다음 사람, 주제도 바뀐다', () => {
  mount()
  fireEvent.click(screen.getByRole('button', { name: '시작' }))
  const first = screen.getByTestId('fivesec-topic').textContent
  advance(5000)
  // 판정하는 동안에도 주제는 보인다
  expect(screen.getByTestId('fivesec-topic').textContent).toBe(first)
  advance(500)
  fireEvent.click(screen.getByRole('button', { name: '성공' }))
  expect(who()).toContain(order[1].animalName)
  expect(marksOf(0, 0)).toBeTruthy()
  // 다음 사람의 주제는 다시 가려진다
  expect(screen.getByTestId('fivesec-topic').textContent).toBe('주제 가림')
  advance(500)
  fireEvent.click(screen.getByRole('button', { name: '시작' }))
  expect(screen.getByTestId('fivesec-topic').textContent).not.toBe(first)
})

test('실패 2번을 먼저 한 사람이 벌칙', () => {
  const { onFinish } = mount()
  turn(false) // 0번 표시 1
  expect(marksOf(0, 1)).toBeTruthy()
  turn(false) // 1번 표시 1
  expect(marksOf(1, 1)).toBeTruthy()
  turn(true) // 0번 통과
  turn(false) // 1번 표시 2
  expect(marksOf(1, 2)).toBeTruthy()
  expect(screen.getByRole('status').textContent).toBe(`${pieceLabel(order[1])}
실패 2번`)
  expect(haptic).toHaveBeenCalledTimes(1)
  advance(END_EFFECT_MS - 1)
  expect(onFinish).not.toHaveBeenCalled()
  advance(1)
  advance(20000)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[1])
})

test('세 바퀴째부터 4초, 다섯 바퀴째부터 3초', () => {
  mount()
  for (let k = 0; k < 4; k++) turn(true)
  expect(screen.getByText('시작을 누르면 주제 공개 · 4초')).toBeTruthy()
  advance(500)
  fireEvent.click(screen.getByRole('button', { name: '시작' }))
  advance(3950)
  expect(screen.queryByRole('button', { name: '성공' })).toBeNull()
  advance(50)
  advance(500)
  fireEvent.click(screen.getByRole('button', { name: '성공' }))
  for (let k = 0; k < 3; k++) turn(true, 4000)
  expect(screen.getByText('시작을 누르면 주제 공개 · 3초')).toBeTruthy()
})

test('여섯 바퀴를 모두 돌면 실패가 가장 많은 사람으로 끝난다', () => {
  const { onFinish } = mount()
  turn(true)
  turn(false) // 1번만 실패 1번
  for (let k = 2; k < 4; k++) turn(true)
  for (let k = 4; k < 8; k++) turn(true, 4000)
  for (let k = 8; k < 11; k++) turn(true, 3000)
  expect(screen.queryByRole('status')).toBeNull()
  turn(true, 3000) // 12번째 차례 = 여섯 바퀴 끝
  expect(screen.getByRole('status').textContent).toBe(`${pieceLabel(order[1])}
실패 1번으로 가장 많음`)
  advance(END_EFFECT_MS)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[1])
})

test('시간이 끝난 직후의 탭은 판정으로 치지 않는다', () => {
  mount()
  fireEvent.click(screen.getByRole('button', { name: '시작' }))
  advance(5000)
  fireEvent.click(screen.getByRole('button', { name: '실패' }))
  expect(marksOf(0, 0)).toBeTruthy()
  expect(who()).toContain(order[0].animalName)
})

test('진행 중 언마운트하면 타이머가 정리된다', () => {
  const { onFinish, unmount } = mount()
  fireEvent.click(screen.getByRole('button', { name: '시작' }))
  advance(1000)
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  advance(20000)
  expect(onFinish).not.toHaveBeenCalled()
})
