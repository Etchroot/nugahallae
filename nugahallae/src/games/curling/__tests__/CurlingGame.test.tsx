import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { CurlingGame } from '../CurlingGame'
import { slideAt, slideMs, stopDistance } from '../logic'
import { RECORD_END_MS } from '../../shared/timing'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))

const order = drawPieces(2, () => 0.5)
let clock = 0
const now = () => clock

beforeEach(() => {
  vi.useFakeTimers()
  clock = 0
})
afterEach(() => vi.useRealTimers())

const advance = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })
const mount = (onFinish = vi.fn()) => {
  render(<CurlingGame order={order} onFinish={onFinish} rng={() => 0.5} now={now} />)
  return onFinish
}
const lane = () => screen.getByTestId('curling-lane')
const stonePos = () => Number(screen.getByTestId('curling-stone').dataset.pos)
/** 화면 크기를 잴 수 없는 테스트 환경에서는 길 길이가 400px. 50ms 동안 upPx만큼 위로 민다(90px → 처음 속도 0.9) */
const flick = (upPx: number, dtMs = 50) => {
  fireEvent.pointerDown(lane(), { pointerId: 1, clientY: 300 })
  clock += dtMs
  fireEvent.pointerUp(lane(), { pointerId: 1, clientY: 300 - upPx })
}
const settle = () => {
  clock += 3000
  advance(16)
}
const tries = () => screen.getByTestId('curling-tries').textContent
const note = () => screen.getByTestId('curling-note').textContent
const press = (name: RegExp | string) => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name }))
}

test('규칙 띠·차례·안내가 보이고 돌은 출발선에 있다', () => {
  mount()
  expect(screen.getByText('점선 넘으면 길 밖 과녁에서 가장 멀면 벌칙')).toBeTruthy()
  expect(screen.getByText('넘으면 길 밖')).toBeTruthy()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[0].animalName)
  expect(note()).toBe('돌을 위로 가볍게 밀기')
  expect(stonePos()).toBe(0)
})

test('민 빠르기로 멈출 자리가 정해지고, 돌은 그 자리까지 미끄러진다', () => {
  mount()
  flick(90) // 처음 속도 0.9 → 0.81에서 멈춤
  clock += 600
  advance(16)
  expect(stonePos()).toBeCloseTo(slideAt(0.9, 600), 2)
  expect(stonePos()).toBeLessThan(stopDistance(0.9))
  clock += slideMs(0.9)
  advance(16)
  expect(stonePos()).toBeCloseTo(0.81, 3)
  expect(tries()).toBe('1번째 1.0칸')
  expect(screen.getByRole('button', { name: '한 번 더' })).toBeTruthy()
})

test('너무 약하거나 아래로 밀면 시도로 세지 않는다', () => {
  mount()
  flick(-80)
  expect(note()).toBe('위로 조금 더 세게 밀기')
  flick(8)
  expect(tries()).toBe('')
  expect(stonePos()).toBe(0)
  flick(90)
  settle()
  expect(tries()).toBe('1번째 1.0칸')
})

test('미끄러지는 동안에는 다시 밀 수 없다', () => {
  mount()
  flick(90)
  clock += 300
  advance(16)
  flick(200)
  settle()
  expect(tries()).toBe('1번째 1.0칸')
})

test('두 번 중 좋은 기록을 쓰고, 가장 먼 사람이 벌칙', () => {
  const onFinish = mount()
  flick(60) // 0.6 → 0.36 → 44.0칸
  settle()
  expect(tries()).toBe('1번째 44.0칸')
  expect(screen.queryByRole('button', { name: /다음 사람|결과 보기/ })).toBeNull()
  press('한 번 더')
  expect(stonePos()).toBe(0)
  flick(90)
  settle()
  expect(tries()).toBe('1번째 44.0칸 · 2번째 1.0칸')
  expect(note()).toBe('기록: 과녁에서 1.0칸')
  press('다음 사람')
  expect(screen.getByTestId('turn-label').textContent).toContain(order[1].animalName)
  expect(tries()).toBe('')
  // 둘째 사람: 한 번은 길 밖, 한 번은 20%
  flick(200)
  settle()
  expect(tries()).toBe('1번째 길 밖')
  press('한 번 더')
  flick(100) // 1.0 → 길 끝에 딱 → 20.0칸
  settle()
  expect(note()).toBe('기록: 과녁에서 20.0칸')
  press('결과 보기')
  const items = screen.getAllByRole('listitem')
  expect(items[0].textContent).toContain('과녁에서 1.0칸')
  expect(items[1].textContent).toContain(pieceLabel(order[1]))
  expect(items[1].className).toContain('rg-lose')
  expect(screen.getByRole('status').textContent).toContain('과녁에서 20.0칸 벗어남')
  advance(RECORD_END_MS - 1)
  expect(onFinish).not.toHaveBeenCalled()
  advance(5000)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[1])
})

test('가볍게 튕긴 밀기(길의 0.45배를 0.1초에)는 과녁 근처에 선다', () => {
  mount()
  flick(180, 100) // 초당 길의 4.5배 → 처음 속도 0.9
  settle()
  expect(tries()).toBe('1번째 1.0칸')
})

test('두 번 다 길 밖이면 100으로 기록된다', () => {
  mount()
  flick(200)
  settle()
  press('한 번 더')
  flick(200)
  settle()
  expect(note()).toBe('두 번 다 길 밖')
  expect(screen.getByRole('button', { name: '다음 사람' })).toBeTruthy()
})

test('미끄러지는 중 언마운트하면 타이머가 남지 않고 onFinish도 없다', () => {
  const onFinish = vi.fn()
  const { unmount } = render(<CurlingGame order={order} onFinish={onFinish} rng={() => 0.5} now={now} />)
  flick(90)
  advance(100)
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  advance(30000)
  expect(onFinish).not.toHaveBeenCalled()
})
