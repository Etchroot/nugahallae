import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces } from '../../../domain/pieces'
import { ProverbGame } from '../ProverbGame'
import { MAX_MS, makeQuestionSets } from '../logic'
import { RECORD_END_MS } from '../../shared/timing'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))

const seeded = (seed: number) => {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

const order = drawPieces(2, () => 0.5)
const sets = makeQuestionSets(order.length, seeded(3))
const questions = sets[0]
let clock = 0
const now = () => clock

beforeEach(() => {
  vi.useFakeTimers()
  clock = 0
})
afterEach(() => vi.useRealTimers())

const advance = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })
const mount = (onFinish = vi.fn()) => {
  const view = render(<ProverbGame order={order} onFinish={onFinish} rng={seeded(3)} now={now} />)
  return { onFinish, ...view }
}
const start = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: '시작' }))
}
const tap = (text: string, wait = 400) => {
  clock += wait
  fireEvent.click(screen.getByRole('button', { name: text }))
}
/** wrongAt번 문제에서 한 번 틀린 뒤 다시 골라 맞힌다 */
const playAll = (wrongAt = -1, who = 0) => {
  start()
  sets[who].forEach((q, i) => {
    if (i === wrongAt) tap(q.options.find((o) => o !== q.back)!, 200)
    tap(q.back, i === wrongAt ? 200 : 400)
  })
}
const next = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: /^(다음 사람|결과 보기)$/ }))
}

test('규칙 띠·차례·시작 버튼이 보이고, 시작 전에는 문제가 보이지 않는다', () => {
  mount()
  expect(screen.getByText('속담 뒷부분 고르기 느리면 벌칙')).toBeTruthy()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[0].animalName)
  expect(screen.queryByTestId('question')).toBeNull()
})

test('시작하면 앞부분과 보기 4개가 세로 한 줄로 나온다', () => {
  mount()
  start()
  expect(screen.getByTestId('question').textContent).toBe(questions[0].front)
  for (const o of questions[0].options) expect(screen.getByRole('button', { name: o })).toBeTruthy()
  expect(document.querySelector('.rg-choices.rg-choices-1')).toBeTruthy()
  expect(document.querySelectorAll('.rg-choice')).toHaveLength(4)
})

test('다 맞히면 걸린 시간, 틀리면 2초가 더해진다', () => {
  mount()
  playAll()
  expect(screen.getByText('2.00초')).toBeTruthy()
  expect(screen.getByText('오답 없음')).toBeTruthy()
  next()
  playAll(1, 1)
  expect(screen.getByText('4.00초')).toBeTruthy()
  expect(screen.getByText('오답 1개 +2초')).toBeTruthy()
})

test('틀리면 같은 문제를 다시 고르고, 틀린 보기는 다시 눌러도 반응이 없다', () => {
  mount()
  start()
  const wrong = questions[0].options.find((o) => o !== questions[0].back)!
  tap(wrong)
  expect(screen.getByTestId('question').textContent).toBe(questions[0].front)
  expect(screen.getByTestId('progress').textContent).toContain('1 / 5')
  expect(screen.getByTestId('progress').textContent).toContain('2.4초 · 오답 +2초')
  expect(screen.getByRole('button', { name: wrong }).getAttribute('aria-disabled')).toBe('true')
  tap(wrong)
  expect(screen.getByTestId('progress').textContent).toContain('2.4초')
  tap(questions[0].back)
  expect(screen.getByTestId('question').textContent).toBe(questions[1].front)
  expect(screen.getByTestId('progress').textContent).not.toContain('오답')
})

test('둘째 사람은 첫 사람과 다른 속담을 푼다', () => {
  mount()
  playAll()
  next()
  start()
  expect(screen.getByTestId('question').textContent).toBe(sets[1][0].front)
  expect(sets[0].map((q) => q.front)).not.toContain(sets[1][0].front)
})

test('가장 오래 걸린 사람이 onFinish로 한 번', () => {
  const { onFinish } = mount()
  playAll()
  next()
  playAll(0, 1)
  next()
  const items = screen.getAllByRole('listitem')
  expect(items[1].className).toContain('rg-lose')
  expect(items[1].textContent).toContain(order[1].animalName)
  expect(screen.getByRole('status').textContent).toContain('4.00초, 가장 오래 걸림')
  advance(RECORD_END_MS - 1)
  expect(onFinish).not.toHaveBeenCalled()
  advance(1)
  advance(5000)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[1])
})

test('상한 시간이 지나면 저절로 끝난다', () => {
  mount()
  start()
  clock += MAX_MS
  advance(100)
  expect(screen.getByText('30.00초')).toBeTruthy()
  expect(screen.getByText('시간 초과')).toBeTruthy()
})

test('진행 중 언마운트하면 타이머가 남지 않고 onFinish도 없다', () => {
  const { onFinish, unmount } = mount()
  start()
  advance(300)
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  advance(60000)
  expect(onFinish).not.toHaveBeenCalled()
})
