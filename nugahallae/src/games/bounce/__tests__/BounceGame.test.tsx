import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { ANIM_MS, BounceGame, SHOWN_MS } from '../BounceGame'
import { LIMIT_MS, PROBLEM_COUNT, answerOf, makeProblems } from '../logic'
import { RECORD_END_MS } from '../../shared/timing'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))

function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

const order = drawPieces(2, () => 0.5)
// 사람마다 다른 문제: 같은 rng에서 차례로 만든다
const sets = (() => {
  const r = seeded(5)
  return order.map(() => makeProblems(r))
})()
const problems = sets[0]
let clock = 0
const now = () => clock

beforeEach(() => {
  vi.useFakeTimers()
  clock = 0
})
afterEach(() => vi.useRealTimers())

const run = (ms: number) => {
  for (let k = 0; k < ms; k += 16) {
    clock += 16
    act(() => { vi.advanceTimersByTime(16) })
  }
}
const mount = (onFinish = vi.fn()) => {
  render(<BounceGame order={order} onFinish={onFinish} rng={seeded(5)} now={now} />)
  return onFinish
}
const start = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: '시작' }))
}
const next = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: /^(다음 사람|결과 보기)$/ }))
}
const pick = (q: number, right: boolean, thinkMs = 480, who = 0) => {
  run(thinkMs)
  const a = answerOf(sets[who][q])
  const slot = right ? a : (a + 1) % 5
  fireEvent.click(screen.getByRole('button', { name: `${slot + 1}번 칸` }))
  run(ANIM_MS + 32)
}

test('칸을 고르면 공이 내려오고 맞았는지 알려 준다', () => {
  mount()
  expect(screen.getByText('공이 떨어질 칸 맞히기 적게 맞히면 벌칙')).toBeTruthy()
  start()
  expect(screen.getByTestId('bounce-note').textContent).toContain('1 / 5 문제')
  run(480)
  fireEvent.click(screen.getByRole('button', { name: `${answerOf(problems[0]) + 1}번 칸` }))
  run(160)
  expect(screen.getByTestId('bounce-ball')).toBeTruthy()
  expect(screen.queryByTestId('bounce-path')).toBeNull()
  run(ANIM_MS)
  expect(screen.getByTestId('bounce-path')).toBeTruthy()
  expect(screen.getByTestId('bounce-note').textContent).toContain('정답')
  run(SHOWN_MS + 32)
  expect(screen.getByTestId('bounce-note').textContent).toContain('2 / 5 문제')
})

test('시간 안에 고르지 않으면 틀린 것으로 넘어간다', () => {
  mount()
  start()
  run(LIMIT_MS + 32)
  run(ANIM_MS + 32)
  expect(screen.getByTestId('bounce-note').textContent).toContain('시간 초과')
})

test('다섯 문제 뒤 기록이 나오고, 적게 맞힌 사람이 onFinish로 한 번', () => {
  const onFinish = mount()
  start()
  for (let q = 0; q < PROBLEM_COUNT; q++) {
    pick(q, q < 3)
    run(SHOWN_MS + 32)
  }
  expect(screen.getByTestId('bounce-note').textContent).toMatch(/^3개 · 2\.\d초$/)
  next()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[1].animalName)
  start()
  for (let q = 0; q < PROBLEM_COUNT; q++) {
    pick(q, q < 2, 480, 1)
    run(SHOWN_MS + 32)
  }
  expect(screen.getByTestId('bounce-note').textContent).toMatch(/^2개/)
  next()
  const items = screen.getAllByRole('listitem')
  expect(items[1].textContent).toContain(pieceLabel(order[1]))
  act(() => { vi.advanceTimersByTime(RECORD_END_MS + 5000) })
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[1])
})

test('정답 수가 같으면 오래 걸린 사람이 벌칙', () => {
  const onFinish = mount()
  start()
  for (let q = 0; q < PROBLEM_COUNT; q++) {
    pick(q, true, 2000)
    run(SHOWN_MS + 32)
  }
  next()
  start()
  for (let q = 0; q < PROBLEM_COUNT; q++) {
    pick(q, true, 480, 1)
    run(SHOWN_MS + 32)
  }
  next()
  act(() => { vi.advanceTimersByTime(RECORD_END_MS) })
  expect(onFinish).toHaveBeenCalledWith(order[0])
})

test('진행 중 언마운트 → 타이머 정리, onFinish 없음', () => {
  const onFinish = vi.fn()
  const { unmount } = render(<BounceGame order={order} onFinish={onFinish} now={now} />)
  start()
  run(320)
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  act(() => { vi.advanceTimersByTime(30000) })
  expect(onFinish).not.toHaveBeenCalled()
})

test('사람마다 다른 문제가 나온다', () => {
  expect(sets[1]).not.toEqual(sets[0])
  mount()
  start()
  for (let q = 0; q < PROBLEM_COUNT; q++) {
    pick(q, true)
    run(SHOWN_MS + 32)
  }
  next()
  start()
  // 둘째 사람의 첫 문제는 둘째 묶음의 정답으로 맞는다
  pick(0, true, 480, 1)
  expect(screen.getByTestId('bounce-note').textContent).toContain('정답 1')
})
