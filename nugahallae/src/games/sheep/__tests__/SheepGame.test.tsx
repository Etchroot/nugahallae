import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces } from '../../../domain/pieces'
import { SheepGame } from '../SheepGame'
import { makeSchedule, makeSchedules } from '../logic'
import { RECORD_END_MS } from '../../shared/timing'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))

const order = drawPieces(2, () => 0.5)
// rng=0.5 → 넘는 양 14마리
const schedule = makeSchedule(() => 0.5)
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
const run = (ms: number) => {
  clock += ms
  advance(16)
}
const tap = (name: string | RegExp) => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name }))
}
const press = (name: string, times: number) => {
  for (let i = 0; i < times; i++) fireEvent.click(screen.getByRole('button', { name }))
}
/** 12에서 시작해 n으로 맞춘다 */
const answer = (n: number) => {
  if (n >= 12) press('1 늘리기', n - 12)
  else press('1 줄이기', 12 - n)
  tap('확정')
}
const playTurn = (n: number) => {
  tap('시작')
  run(schedule.total)
  answer(n)
}

test('양이 지나가는 동안에는 답을 정할 수 없고, 다 지나가면 답을 정한다', () => {
  render(<SheepGame order={order} onFinish={vi.fn()} rng={() => 0.5} now={now} />)
  expect(schedule.crossed).toBe(14)
  expect(screen.getByText('넘은 양만 세기 가장 많이 틀리면 벌칙')).toBeTruthy()
  tap('시작')
  run(schedule.sheep[0].at + 300)
  expect(screen.getAllByTestId('sheep-one').length).toBeGreaterThan(0)
  expect(screen.queryByRole('button', { name: '확정' })).toBeNull()
  run(schedule.total - schedule.sheep[0].at - 301)
  expect(screen.queryByRole('button', { name: '확정' })).toBeNull()
  run(1)
  expect(screen.getByRole('button', { name: '확정' })).toBeTruthy()
  expect(screen.getByTestId('sheep-guess').textContent).toBe('12마리')
  press('1 늘리기', 3)
  press('1 줄이기', 1)
  expect(screen.getByTestId('sheep-guess').textContent).toBe('14마리')
})

test('정한 뒤에도 정답은 결과 화면 전까지 보이지 않는다', () => {
  render(<SheepGame order={order} onFinish={vi.fn()} rng={() => 0.5} now={now} />)
  playTurn(10)
  expect(screen.getByTestId('sheep-guess').textContent).toBe('10마리')
  expect(document.body.textContent).not.toContain('14')
  expect(document.body.textContent).not.toContain('오차')
})

test('끝까지 하면 가장 많이 틀린 사람으로 onFinish가 한 번 불린다', () => {
  const onFinish = vi.fn()
  render(<SheepGame order={order} onFinish={onFinish} rng={() => 0.5} now={now} />)
  playTurn(13) // 오차 1
  tap('다음 사람')
  expect(screen.getByTestId('turn-label').textContent).toContain(order[1].animalName)
  playTurn(18) // 오차 4
  tap('결과 보기')
  const items = screen.getAllByRole('listitem')
  expect(items[1].textContent).toContain(order[1].animalName)
  expect(items[1].textContent).toContain('18마리 / 정답 14')
  advance(RECORD_END_MS - 1)
  expect(onFinish).not.toHaveBeenCalled()
  advance(5000)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[1])
})

test('도중에 화면이 가려지면 같은 사람이 처음부터 다시 본다', () => {
  render(<SheepGame order={order} onFinish={vi.fn()} rng={() => 0.5} now={now} />)
  tap('시작')
  run(3000)
  setVisibility('hidden')
  act(() => { document.dispatchEvent(new Event('visibilitychange')) })
  setVisibility('visible')
  expect(screen.getByText('다시 하기')).toBeTruthy()
  expect(vi.getTimerCount()).toBe(0)
  tap('시작')
  run(schedule.total - 1)
  expect(screen.queryByRole('button', { name: '확정' })).toBeNull()
  run(1)
  expect(screen.getByRole('button', { name: '확정' })).toBeTruthy()
})

test('진행 중 언마운트하면 타이머가 남지 않는다', () => {
  const onFinish = vi.fn()
  const { unmount } = render(<SheepGame order={order} onFinish={onFinish} rng={() => 0.5} now={now} />)
  tap('시작')
  run(500)
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  expect(onFinish).not.toHaveBeenCalled()
})

test('사람마다 다른 양 떼가 나오고, 각자의 정답으로 오차를 잰다', () => {
  const seeded = () => {
    let s = 11
    return () => {
      s = (s * 1664525 + 1013904223) % 4294967296
      return s / 4294967296
    }
  }
  const [a, b] = makeSchedules(seeded(), 2)
  expect(JSON.stringify(a.sheep)).not.toBe(JSON.stringify(b.sheep))
  const onFinish = vi.fn()
  render(<SheepGame order={order} onFinish={onFinish} rng={seeded()} now={now} />)
  // 첫 사람은 정답, 둘째 사람은 자기 정답에서 3마리 틀림
  tap('시작')
  run(a.total)
  answer(a.crossed)
  tap('다음 사람')
  tap('시작')
  run(b.total)
  answer(b.crossed + 3)
  tap('결과 보기')
  const items = screen.getAllByRole('listitem')
  expect(items[0].textContent).toContain(`${a.crossed}마리 / 정답 ${a.crossed}`)
  expect(items[1].textContent).toContain(`${b.crossed + 3}마리 / 정답 ${b.crossed}`)
  advance(RECORD_END_MS)
  expect(onFinish).toHaveBeenCalledWith(order[1])
})
