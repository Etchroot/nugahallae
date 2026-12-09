import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { MathGame } from '../MathGame'
import { COUNT, LIMIT_MS, makeProblemSets } from '../logic'
import { RECORD_END_MS } from '../../shared/timing'
import { getResultDetail } from '../../shared/resultDetail'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))

const seeded = (s: number) => () => {
  s = (s * 1664525 + 1013904223) % 4294967296
  return s / 4294967296
}
const order = drawPieces(3, () => 0.5)
const sets = makeProblemSets(seeded(61), order.length)
const problems = sets[0]
let clock = 0
const now = () => clock

beforeEach(() => {
  vi.useFakeTimers()
  clock = 0
})
afterEach(() => vi.useRealTimers())

const advance = (ms: number) => {
  clock += ms
  act(() => { vi.advanceTimersByTime(ms) })
}
const mount = (onFinish = vi.fn()) => {
  const view = render(<MathGame order={order} onFinish={onFinish} rng={seeded(61)} now={now} />)
  return { onFinish, ...view }
}
const start = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: '시작' }))
}
const next = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: /^(다음 사람|결과 보기)$/ }))
}
const key = (name: string) => fireEvent.pointerDown(screen.getByRole('button', { name }))
const type = (n: number) => {
  for (const ch of String(n)) key(ch)
  key('확인')
}
const play = (ms: number, wrongAt: number[] = [], who = 0) => {
  start()
  for (let q = 0; q < COUNT; q++) {
    advance(ms)
    type(sets[who][q].answer + (wrongAt.includes(q) ? 1 : 0))
  }
}

test('규칙 띠·차례·시작 버튼, 기기 키보드를 띄우는 입력칸이 없다', () => {
  mount()
  expect(screen.getByText(/다섯 문제 암산\s+느리면 벌칙/)).toBeTruthy()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[0].animalName)
  start()
  expect(document.querySelector('input, textarea')).toBeNull()
  expect(screen.getByTestId('math-problem').textContent).toBe(problems[0].text)
})

test('숫자판: 입력·지우기, 빈 답으로는 확인되지 않는다', () => {
  mount()
  start()
  key('확인')
  expect(screen.getByTestId('math-status').textContent).toBe('1 / 5')
  key('1')
  key('2')
  key('지우기')
  key('7')
  expect(screen.getByTestId('math-input').textContent).toBe('17')
})

test('틀리면 2초가 더해지고 다음 문제로 넘어간다', () => {
  mount()
  start()
  advance(1000)
  type(problems[0].answer + 1)
  expect(screen.getByTestId('math-status').textContent).toBe('2 / 5 · 오답 +2초')
  expect(screen.getByTestId('math-problem').textContent).toBe(problems[1].text)
  expect(screen.getByTestId('math-input').textContent).toBe('')
  for (let q = 1; q < COUNT; q++) {
    advance(1000)
    type(problems[q].answer)
  }
  expect(screen.getByTestId('math-record').textContent).toBe('7.00초')
})

test('12초 동안 답하지 않으면 틀린 것으로 넘어간다', () => {
  mount()
  start()
  advance(LIMIT_MS)
  expect(screen.getByTestId('math-status').textContent).toBe('2 / 5 · 시간 초과 +2초')
})

test('끝까지: 가장 오래 걸린 사람이 onFinish로 한 번', () => {
  const { onFinish } = mount()
  play(2000, [4]) // 12.00
  next()
  play(1000, [], 1) // 5.00
  next()
  play(1500, [], 2) // 7.50
  next()
  const items = screen.getAllByRole('listitem')
  expect(items[2].textContent).toContain(pieceLabel(order[0]))
  expect(items[2].textContent).toContain('12.00초 (틀림 1)')
  expect(screen.getByRole('status').textContent).toBe(`${pieceLabel(order[0])}\n12.00초, 가장 오래 걸림`)
  expect(getResultDetail().reason).toBe('12.00초, 가장 오래 걸림')
  advance(RECORD_END_MS - 1)
  expect(onFinish).not.toHaveBeenCalled()
  advance(1)
  advance(5000)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[0])
})

test('진행 중 언마운트하면 타이머가 남지 않는다', () => {
  const { onFinish, unmount } = mount()
  start()
  advance(1000)
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  advance(30000)
  expect(onFinish).not.toHaveBeenCalled()
})

test('사람마다 문제가 다르고 종류 구성은 같다(앞사람 답을 베낄 수 없다)', () => {
  mount()
  play(1000)
  next()
  start()
  expect(screen.getByTestId('math-problem').textContent).toBe(sets[1][0].text)
  expect(sets[1].map((p) => p.kind)).toEqual(sets[0].map((p) => p.kind))
  expect(sets[1].map((p) => p.text)).not.toEqual(sets[0].map((p) => p.text))
})
