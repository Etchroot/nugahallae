import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { JumpRopeGame } from '../JumpRopeGame'
import { COUNT_STEP_MS, beatAt, closeAt, windowOf } from '../logic'
import { END_EFFECT_MS } from '../../shared/timing'
import { haptic } from '../../../platform/sdk'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))

const order = drawPieces(3, () => 0.5)
let clock = 0
let origin = 0
const now = () => clock
const advance = (ms: number) =>
  act(() => {
    clock += ms
    vi.advanceTimersByTime(ms)
  })
/** 줄이 돌기 시작한 뒤 t ms가 되는 순간으로 간다 */
const goTo = (t: number) => advance(origin + t - clock)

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
const begin = (rng = () => 0, onFinish = vi.fn()) => {
  const r = render(<JumpRopeGame order={order} onFinish={onFinish} rng={rng} now={now} />)
  fireEvent.click(screen.getByRole('button', { name: '시작' }))
  advance(COUNT_STEP_MS * 3)
  origin = clock
  return { onFinish, ...r }
}
const overlayText = () => document.querySelector('.rg-overlay')?.textContent ?? null
const laps = () => screen.getByTestId('jumprope-laps').textContent

test('시작하면 3-2-1을 세고, 그동안 누른 것은 무시한다', () => {
  const onFinish = vi.fn()
  render(<JumpRopeGame order={order} onFinish={onFinish} rng={() => 0} now={now} />)
  expect(screen.getByText('줄이 바닥에 올 때 누르기 걸리면 벌칙')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: '시작' }))
  expect(screen.getByTestId('jumprope-count').textContent).toBe('3')
  press(0)
  advance(COUNT_STEP_MS)
  expect(screen.getByTestId('jumprope-count').textContent).toBe('2')
  advance(COUNT_STEP_MS)
  expect(screen.getByTestId('jumprope-count').textContent).toBe('1')
  advance(COUNT_STEP_MS)
  expect(screen.queryByTestId('jumprope-count')).toBeNull()
  expect(laps()).toBe('0번 넘음')
  expect(overlayText()).toBeNull()
})

test('모두 구간 안에 누르면 다음 바퀴로 넘어간다', () => {
  begin()
  goTo(beatAt(0) - windowOf(0))
  press(0)
  goTo(beatAt(0))
  press(1)
  goTo(beatAt(0) + windowOf(0))
  press(2)
  expect(screen.getAllByText('넘음')).toHaveLength(3)
  goTo(closeAt(0) + 16)
  expect(overlayText()).toBeNull()
  expect(laps()).toBe('1번 넘음')
  expect(screen.queryByText('넘음')).toBeNull()
})

test('줄이 지나갈 때까지 안 누른 사람이 벌칙, onFinish 1회', () => {
  const { onFinish } = begin()
  goTo(beatAt(0))
  press(0)
  press(2)
  goTo(closeAt(0))
  expect(overlayText()).toBeNull()
  goTo(closeAt(0) + 16)
  expect(overlayText()).toBe(`${pieceLabel(order[1])}\n줄에 걸림`)
  // 안 눌러서 걸린 사람 칸에도 표시가 뜬다
  expect(tile(1).textContent).toContain('걸림')
  expect(screen.getAllByText('걸림')).toHaveLength(1)
  expect(haptic).toHaveBeenCalledTimes(1)
  press(1)
  advance(END_EFFECT_MS)
  advance(20000)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[1])
})

test('구간 밖에서 누르면 걸리고, 그 뒤에 맞춰 눌러도 소용없다', () => {
  const { onFinish } = begin()
  goTo(500)
  press(2)
  expect(screen.getByText('걸림')).toBeTruthy()
  goTo(beatAt(0))
  press(0)
  press(1)
  press(2)
  goTo(closeAt(0) + 16)
  expect(overlayText()).toBe(`${pieceLabel(order[2])}\n줄에 걸림`)
  advance(END_EFFECT_MS)
  expect(onFinish).toHaveBeenCalledWith(order[2])
})

test('출발 직후 줄이 파란 구간을 벗어나기 전의 누름은 무시된다', () => {
  begin()
  goTo(130)
  press(0)
  expect(screen.queryByText('걸림')).toBeNull()
  goTo(windowOf(0) + 1)
  press(1)
  expect(screen.getAllByText('걸림')).toHaveLength(1)
  goTo(beatAt(0))
  press(0)
  expect(screen.getAllByText('넘음')).toHaveLength(1)
})

test('같은 바퀴에 여럿이 걸리면 rng로 한 명', () => {
  const { onFinish } = begin(() => 0.99)
  goTo(beatAt(0))
  press(1)
  goTo(closeAt(0) + 16)
  expect(overlayText()).toBe(`${pieceLabel(order[2])}\n줄에 걸림 (걸린 사람 중 무작위)`)
  expect(screen.getAllByText('걸림')).toHaveLength(2)
  advance(END_EFFECT_MS)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[2])
})

test('두 번째 바퀴는 빨라진 주기에 맞춰 판정한다', () => {
  begin()
  goTo(beatAt(0))
  press(0)
  press(1)
  press(2)
  goTo(beatAt(1))
  press(0)
  press(1)
  press(2)
  goTo(closeAt(1) + 16)
  expect(overlayText()).toBeNull()
  expect(laps()).toBe('2번 넘음')
})

test('화면 갱신이 밀려도 누른 시각으로 판정한다', () => {
  begin()
  // 타이머는 돌리지 않고 시계만 보낸다
  act(() => {
    clock = origin + beatAt(0)
  })
  press(0)
  press(1)
  press(2)
  act(() => {
    clock = origin + beatAt(1)
  })
  press(0)
  expect(overlayText()).toBeNull()
  expect(laps()).toBe('1번 넘음')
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
