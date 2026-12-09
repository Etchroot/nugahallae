import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { BalanceGame } from '../BalanceGame'
import { LIMIT_MS, START, STEP_MS, isOff, makeWind, step, windAt } from '../logic'
import type { Input } from '../logic'
import { RECORD_END_MS } from '../../shared/timing'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))

const order = drawPieces(2, () => 0.5)
const wind = makeWind(() => 0.5) // 계속 오른쪽으로 미는 바람
/** 같은 입력을 계속 넣었을 때 공이 떨어지는 시각 */
const fallMs = (input: Input) => {
  let s = START
  for (let t = 0; t < LIMIT_MS; t += STEP_MS) {
    s = step(s, input, windAt(wind, t), STEP_MS / 1000)
    if (isOff(s)) return t + STEP_MS
  }
  return LIMIT_MS
}
const sec = (ms: number) => `${(ms / 1000).toFixed(2)}초`

let clock = 0
const now = () => clock

beforeEach(() => {
  vi.useFakeTimers()
  clock = 0
})
afterEach(() => vi.useRealTimers())

const advance = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })
const mount = (onFinish = vi.fn()) => {
  render(<BalanceGame order={order} onFinish={onFinish} rng={() => 0.5} now={now} />)
  return onFinish
}
const start = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: '시작' }))
}
const run = (ms: number) => {
  for (let k = 0; k < ms; k += 16) {
    clock += 16
    advance(16)
  }
}
const next = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: /^(다음 사람|결과 보기)$/ }))
}
const time = () => screen.getByTestId('balance-time').textContent

test('규칙 띠·차례·시작 버튼과 두 버튼이 보인다', () => {
  mount()
  expect(screen.getByText('공을 가장 빨리 떨어뜨리면 벌칙')).toBeTruthy()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[0].animalName)
  expect(screen.getByRole('button', { name: '시작' })).toBeTruthy()
  expect(screen.getByRole('button', { name: '왼쪽' })).toBeTruthy()
  expect(screen.getByRole('button', { name: '오른쪽' })).toBeTruthy()
  expect(time()).toBe('0.0초')
})

test('가만두면 바람에 떨어지고, 바람 쪽으로 누르면 더 빨리 떨어진다. 짧게 버틴 사람이 벌칙', () => {
  const idle = fallMs(0)
  const pushed = fallMs(1)
  expect(idle).toBeLessThan(LIMIT_MS)
  expect(pushed).toBeLessThan(idle)
  const onFinish = mount()
  start()
  run(idle + 100)
  expect(time()).toBe(sec(idle))
  expect(screen.getByText('공 떨어짐')).toBeTruthy()
  next()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[1].animalName)
  expect(time()).toBe('0.0초')
  start()
  fireEvent.pointerDown(screen.getByRole('button', { name: '오른쪽' }))
  run(pushed + 100)
  expect(time()).toBe(sec(pushed))
  expect(screen.queryByRole('button', { name: '다음 사람' })).toBeNull()
  next()
  const items = screen.getAllByRole('listitem')
  expect(items[1].textContent).toContain(pieceLabel(order[1]))
  expect(items[1].className).toContain('rg-lose')
  expect(screen.getByRole('status').textContent).toContain(`${sec(pushed)} 만에 떨어뜨림`)
  advance(RECORD_END_MS - 1)
  expect(onFinish).not.toHaveBeenCalled()
  advance(5000)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[1])
})

test('반대쪽을 눌러 버티면 가만둔 것보다 오래 간다', () => {
  mount()
  start()
  const idle = fallMs(0)
  // 바람(오른쪽)과 반대인 왼쪽을 짧게 눌렀다 떼기를 되풀이한다
  for (let k = 0; k < idle + 400; k += 160) {
    fireEvent.pointerDown(screen.getByRole('button', { name: '왼쪽' }))
    run(32)
    fireEvent.pointerUp(screen.getByRole('button', { name: '왼쪽' }))
    run(128)
    if (screen.queryByText('공 떨어짐')) break
  }
  const lasted = Number(time()!.replace('초', '')) * 1000
  expect(lasted).toBeGreaterThan(idle)
})

test('화면 갱신이 밀려도 기록은 같다(스텝 크기가 고정)', () => {
  mount()
  start()
  const idle = fallMs(0)
  clock += idle + 500
  advance(16)
  expect(time()).toBe(sec(idle))
})

test('왼쪽을 계속 누르면 바람을 이기고 왼쪽으로 떨어진다', () => {
  mount()
  start()
  fireEvent.pointerDown(screen.getByRole('button', { name: '왼쪽' }))
  run(fallMs(-1) + 100)
  expect(time()).toBe(sec(fallMs(-1)))
})

test('진행 중 언마운트하면 타이머가 남지 않고 onFinish도 없다', () => {
  const onFinish = vi.fn()
  const { unmount } = render(<BalanceGame order={order} onFinish={onFinish} rng={() => 0.5} now={now} />)
  start()
  advance(300)
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  advance(40000)
  expect(onFinish).not.toHaveBeenCalled()
})

test('바람 방향을 무대에 보여 준다', () => {
  mount()
  expect(screen.getByTestId('balance-wind').textContent).toBe('바람이 막대를 밀어냄')
  start()
  run(32)
  // rng 0.5 → 오른쪽으로 미는 바람
  expect(screen.getByTestId('balance-wind').textContent).toBe('바람 →')
})
