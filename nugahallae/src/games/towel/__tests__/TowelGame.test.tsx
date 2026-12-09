import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { TowelGame } from '../TowelGame'
import { WALK_MIN_MS, limitFor } from '../logic'
import { END_EFFECT_MS } from '../../shared/timing'
import { haptic } from '../../../platform/sdk'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))

const order = drawPieces(4, () => 0.5)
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

const tile = (i: number) => screen.getByRole('button', { name: pieceLabel(order[i]) })
let pid = 0
const press = (i: number) => {
  const e = new Event('pointerdown', { bubbles: true, cancelable: true })
  Object.assign(e, { pointerId: ++pid, pointerType: 'touch' })
  fireEvent(tile(i), e)
}
/** 판마다 [받을 사람 rng, 도는 시간 rng]. 다 쓰면 0(0번 사람, 1.5초) */
const rngOf = (seq: number[]) => () => seq.shift() ?? 0
const begin = (seq: number[] = [], onFinish = vi.fn()) => {
  const r = render(<TowelGame order={order} onFinish={onFinish} rng={rngOf(seq)} now={now} />)
  fireEvent.click(screen.getByRole('button', { name: '시작' }))
  return { onFinish, ...r }
}
const overlayText = () => document.querySelector('.rg-overlay')?.textContent ?? null
const runnerX = () => Number(screen.getByTestId('towel-runner').getAttribute('cx'))

test('시작하면 한 친구가 원 밖을 돌고, 정한 시간이 지나야 수건이 놓인다', () => {
  render(<TowelGame order={order} onFinish={() => {}} rng={rngOf([0.5, 0])} now={now} />)
  expect(screen.getByText('내 뒤에 수건 놓이면 누르기 늦으면 벌칙')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: '시작' }))
  const x0 = runnerX()
  advance(400)
  expect(runnerX()).not.toBe(x0)
  advance(WALK_MIN_MS - 400 - 16)
  expect(screen.queryByTestId('towel-cloth')).toBeNull()
  advance(16)
  expect(screen.getByTestId('towel-cloth')).toBeTruthy()
  expect(tile(2).textContent).toContain('수건')
})

test('수건이 놓인 사람이 시간 안에 누르면 통과하고 다음 판이 시작된다', () => {
  const { onFinish } = begin([0.5, 0])
  advance(WALK_MIN_MS)
  advance(limitFor(0))
  press(2)
  expect(overlayText()).toBeNull()
  expect(screen.getByTestId('towel-round').textContent).toBe('1번 잡음')
  expect(screen.queryByTestId('towel-cloth')).toBeNull()
  expect(tile(2).textContent).toContain('통과')
  advance(WALK_MIN_MS)
  expect(tile(0).textContent).toContain('수건')
  expect(onFinish).not.toHaveBeenCalled()
})

test('제한 시간 안에 못 누르면 그 사람이 벌칙, onFinish 1회', () => {
  const { onFinish } = begin([0.5, 0])
  advance(WALK_MIN_MS)
  advance(limitFor(0))
  expect(overlayText()).toBeNull()
  advance(16)
  expect(overlayText()).toBe(`${pieceLabel(order[2])}\n수건 놓침`)
  expect(haptic).toHaveBeenCalledTimes(1)
  press(2)
  advance(END_EFFECT_MS - 16 - 1)
  expect(onFinish).not.toHaveBeenCalled()
  advance(1)
  advance(20000)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[2])
})

test('판마다 제한 시간이 0.15초씩 줄어든다', () => {
  begin([0.5, 0])
  advance(WALK_MIN_MS)
  press(2)
  advance(WALK_MIN_MS) // 둘째 판: 0번 사람
  advance(limitFor(1))
  expect(overlayText()).toBeNull()
  advance(16)
  expect(overlayText()).toBe(`${pieceLabel(order[0])}\n수건 놓침`)
})

test('수건이 놓이기 전에 누르면 누른 사람이 벌칙', () => {
  const { onFinish } = begin([0.5, 0])
  advance(700)
  press(2)
  expect(overlayText()).toBe(`${pieceLabel(order[2])}\n잘못 누름`)
  advance(END_EFFECT_MS)
  advance(20000)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[2])
})

test('수건이 다른 사람 뒤에 놓였는데 누르면 누른 사람이 벌칙', () => {
  const { onFinish } = begin([0.5, 0])
  advance(WALK_MIN_MS)
  press(1)
  expect(overlayText()).toBe(`${pieceLabel(order[1])}\n잘못 누름`)
  press(2)
  advance(END_EFFECT_MS)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[1])
})

test('시간이 지난 뒤에 누르면 틱 전이라도 늦은 것으로 본다', () => {
  begin([0.5, 0])
  advance(WALK_MIN_MS)
  act(() => {
    clock += limitFor(0) + 1
  })
  press(2)
  expect(overlayText()).toBe(`${pieceLabel(order[2])}\n수건 놓침`)
})

test('시작 전에는 눌러도 아무 일도 없다', () => {
  const onFinish = vi.fn()
  render(<TowelGame order={order} onFinish={onFinish} rng={rngOf([])} now={now} />)
  press(1)
  advance(5000)
  expect(overlayText()).toBeNull()
  expect(onFinish).not.toHaveBeenCalled()
})

test('진행 중 언마운트하면 타이머가 정리된다', () => {
  const { onFinish, unmount } = begin()
  advance(500)
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  advance(20000)
  expect(onFinish).not.toHaveBeenCalled()
  expect(haptic).not.toHaveBeenCalled()
})
