import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { JumpGame } from '../JumpGame'
import { RECORD_END_MS } from '../../shared/timing'
import { JUMP_MS, OBSTACLES, makeArrivals } from '../logic'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))
vi.mock('../../../platform/sound', () => ({ playSfx: vi.fn() }))

const order = drawPieces(3, () => 0.5)
const arrivals = makeArrivals(() => 0.5)
let clock = 0
let began = 0
const now = () => clock

beforeEach(() => {
  vi.useFakeTimers()
  clock = 0
})
afterEach(() => vi.useRealTimers())

/** 시작 기준 시각 t(ms)까지 16ms씩 진행 */
const runTo = (t: number) =>
  act(() => {
    while (clock - began < t) {
      clock += 16
      vi.advanceTimersByTime(16)
    }
  })
const mount = (onFinish = vi.fn(), people = order) => {
  render(<JumpGame order={people} onFinish={onFinish} rng={() => 0.5} now={now} />)
  return onFinish
}
const start = () => {
  clock += 500
  began = clock
  fireEvent.click(screen.getByRole('button', { name: '시작' }))
}
const jump = () => fireEvent.pointerDown(screen.getByRole('button', { name: '점프' }))
const count = () => screen.getByTestId('jump-count').textContent
const meHeight = () => Number(screen.getByTestId('jump-me').getAttribute('data-height'))
/** 앞에서부터 n개를 넘고, 그다음 장애물에 부딪힌다(n이 30이면 끝까지) */
const playRound = (n: number) => {
  start()
  for (let i = 0; i < n; i++) {
    runTo(arrivals[i] - JUMP_MS / 2)
    jump()
  }
  runTo((n < OBSTACLES ? arrivals[n] : arrivals[OBSTACLES - 1]) + 600)
}
const next = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: /^(다음 사람|결과 보기)$/ }))
}

test('규칙 띠·차례·시작 버튼이 보인다', () => {
  mount()
  expect(screen.getByText('눌러서 뛰어넘기 가장 적게 넘으면 벌칙')).toBeTruthy()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[0].animalName)
  expect(screen.getByRole('button', { name: '시작' })).toBeTruthy()
  expect(screen.getByTestId('jump-me').textContent).toBe(order[0].emoji)
})

test('누르면 0.5초 동안 포물선으로 뛰고, 공중에서는 다시 뛸 수 없다', () => {
  mount()
  start()
  runTo(160)
  expect(meHeight()).toBe(0)
  jump() // 160ms에 뜀
  runTo(160 + 256)
  expect(meHeight()).toBeGreaterThan(60)
  jump() // 공중: 무시
  runTo(160 + 512)
  expect(meHeight()).toBe(0)
})

test('무대를 눌러도, 스페이스를 눌러도 뛴다', () => {
  mount()
  start()
  fireEvent.pointerDown(screen.getByTestId('jump-field'))
  runTo(256)
  expect(meHeight()).toBeGreaterThan(60)
  runTo(640)
  expect(meHeight()).toBe(0)
  fireEvent.keyDown(window, { key: ' ' })
  runTo(640 + 256)
  expect(meHeight()).toBeGreaterThan(60)
})

test('안 뛰면 첫 장애물에 부딪혀 0개로 끝난다', () => {
  mount()
  playRound(0)
  expect(count()).toBe('0')
  expect(screen.getByText('부딪힘')).toBeTruthy()
  expect(screen.queryByRole('button', { name: '점프' })).toBeNull()
})

test('제때 뛰면 넘은 개수가 올라간다', () => {
  mount()
  playRound(3)
  expect(count()).toBe('3')
  expect(screen.getByText('부딪힘')).toBeTruthy()
})

test('30개를 모두 넘으면 끝난다', () => {
  mount()
  playRound(OBSTACLES)
  expect(count()).toBe('30')
  expect(screen.getByText('모두 넘음')).toBeTruthy()
})

test('끝까지 진행하면 가장 적게 넘은 사람으로 onFinish 1회', () => {
  const onFinish = mount()
  playRound(4)
  next()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[1].animalName)
  playRound(6)
  next()
  playRound(2)
  expect(screen.queryByRole('button', { name: '다음 사람' })).toBeNull()
  next()
  const items = screen.getAllByRole('listitem')
  expect(items[2].textContent).toContain(pieceLabel(order[2]))
  expect(screen.getByRole('status').textContent).toBe(`${pieceLabel(order[2])}\n2개로 가장 적게 넘음`)
  // 결과 목록도 공용 틀(규칙 띠 두 줄)을 쓴다
  expect(screen.getByText('눌러서 뛰어넘기 가장 적게 넘으면 벌칙')).toBeTruthy()
  act(() => {
    vi.advanceTimersByTime(RECORD_END_MS - 1)
  })
  expect(onFinish).not.toHaveBeenCalled()
  act(() => {
    vi.advanceTimersByTime(5000)
  })
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[2])
})

test('진행 중 언마운트하면 타이머가 남지 않는다', () => {
  const onFinish = vi.fn()
  const { unmount } = render(<JumpGame order={order} onFinish={onFinish} rng={() => 0.5} now={now} />)
  start()
  runTo(320)
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  expect(onFinish).not.toHaveBeenCalled()
})
