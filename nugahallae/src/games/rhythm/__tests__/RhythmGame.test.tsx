import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { RhythmGame } from '../RhythmGame'
import { beatTime, deadlineAt, idealTime } from '../logic'
import { RECORD_END_MS } from '../../shared/timing'
import { playSfx, playTickTrain } from '../../../platform/sound'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))
const stopTrain = vi.fn()
vi.mock('../../../platform/sound', () => ({
  playSfx: vi.fn(),
  playTickTrain: vi.fn(() => ({ stop: () => stopTrain() })),
}))

const order = drawPieces(2, () => 0.5)
// rng 0.5 → 간격 700ms. 박자 700·1400·2100·2800, 누를 시각 3500·4200·4900·5600
const GAP = 700
let clock = 0
const now = () => clock

beforeEach(() => {
  vi.useFakeTimers()
  clock = 0
  vi.mocked(playSfx).mockClear()
  vi.mocked(playTickTrain).mockClear()
  stopTrain.mockClear()
})
afterEach(() => vi.useRealTimers())

const advance = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })
const mount = (onFinish = vi.fn()) => {
  render(<RhythmGame order={order} onFinish={onFinish} rng={() => 0.5} now={now} />)
  return onFinish
}
const start = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: '시작' }))
  return clock
}
/** 시작 후 t(ms) 시각까지 16ms씩 흘려보낸다 */
const runTo = (t0: number, t: number) => {
  while (clock < t0 + t) {
    const d = Math.min(16, t0 + t - clock)
    clock += d
    advance(d)
  }
}
const pad = () => screen.getByTestId('rhythm-pad')
const tapAt = (t0: number, times: number[]) => {
  for (const t of times) {
    runTo(t0, t)
    fireEvent.pointerDown(pad())
  }
}
const next = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: /^(다음 사람|결과 보기)$/ }))
}
const heard = () => screen.getAllByTestId('rhythm-beat').filter((e) => e.className.includes('rhythm-heard')).length
const tapped = () => screen.getAllByTestId('rhythm-tap').filter((e) => e.dataset.on === 'true').length
const note = () => screen.getByTestId('rhythm-note').textContent

test('규칙 띠·차례·시작 버튼이 보인다', () => {
  mount()
  expect(screen.getByText('들은 박자대로 누르기 가장 어긋나면 벌칙')).toBeTruthy()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[0].animalName)
  expect(screen.getByRole('button', { name: '시작' })).toBeTruthy()
  expect(heard()).toBe(0)
  expect(note()).toBe('시작 누르면 박자 네 번')
})

test('같은 간격으로 네 번 소리가 예약되고, 소리 없이도 원이 번쩍인다', () => {
  mount()
  const t0 = start()
  expect(playTickTrain).toHaveBeenCalledTimes(1)
  expect(playTickTrain).toHaveBeenCalledWith([0.7, 1.4, 2.1, 2.8], 'countBeep')
  runTo(t0, beatTime(GAP, 0) - 20)
  expect(heard()).toBe(0)
  expect(pad().className).not.toContain('rhythm-lit')
  expect(note()).toBe('박자 듣기')
  runTo(t0, beatTime(GAP, 0) + 16)
  expect(heard()).toBe(1)
  expect(pad().className).toContain('rhythm-lit')
  runTo(t0, beatTime(GAP, 0) + 300)
  expect(pad().className).not.toContain('rhythm-lit')
  runTo(t0, beatTime(GAP, 3) + 16)
  expect(heard()).toBe(4)
  expect(note()).toBe('같은 박자로 네 번 누르기')
})

test('박자를 듣는 동안 누른 것은 세지 않는다', () => {
  mount()
  const t0 = start()
  tapAt(t0, [beatTime(GAP, 1), beatTime(GAP, 3) + 50])
  expect(tapped()).toBe(0)
  tapAt(t0, [idealTime(GAP, 0)])
  expect(tapped()).toBe(1)
})

test('누른 간격의 어긋남 합이 기록이고, 가장 큰 사람이 벌칙', () => {
  const onFinish = mount()
  const ideal = [0, 1, 2, 3].map((i) => idealTime(GAP, i))
  // 늦게 시작해도 간격이 맞으면 오차 0
  tapAt(start(), ideal.map((t) => t + 480))
  expect(note()).toBe('오차 0ms')
  expect(vi.mocked(playSfx).mock.calls.map((c) => c[0])).toEqual(['record'])
  next()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[1].animalName)
  expect(heard()).toBe(0)
  expect(tapped()).toBe(0)
  tapAt(start(), [ideal[0] - 100, ideal[1] + 100, ideal[2] - 100, ideal[3] + 100])
  expect(note()).toBe('오차 600ms')
  expect(screen.queryByRole('button', { name: '다음 사람' })).toBeNull()
  next()
  const items = screen.getAllByRole('listitem')
  expect(items[1].textContent).toContain(pieceLabel(order[1]))
  expect(items[1].className).toContain('rg-lose')
  expect(screen.getByRole('status').textContent).toContain('오차 600ms로 가장 어긋남')
  advance(RECORD_END_MS - 1)
  expect(onFinish).not.toHaveBeenCalled()
  advance(5000)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[1])
})

test('8초 안에 다 못 누르면 못 누른 횟수마다 간격만큼 더한다', () => {
  mount()
  const t0 = start()
  tapAt(t0, [idealTime(GAP, 0) + 20])
  runTo(t0, deadlineAt(GAP) + 16)
  expect(note()).toBe(`시간 종료 · 오차 ${3 * GAP}ms`)
  expect(screen.getByRole('button', { name: '다음 사람' })).toBeTruthy()
})

test('진행 중 언마운트하면 타이머·예약한 소리가 남지 않고 onFinish도 없다', () => {
  const onFinish = vi.fn()
  const { unmount } = render(<RhythmGame order={order} onFinish={onFinish} rng={() => 0.5} now={now} />)
  start()
  advance(300)
  unmount()
  expect(stopTrain).toHaveBeenCalledTimes(1)
  expect(vi.getTimerCount()).toBe(0)
  advance(30000)
  expect(onFinish).not.toHaveBeenCalled()
})
