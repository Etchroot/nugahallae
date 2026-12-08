import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces } from '../../../domain/pieces'
import { ProverbGame } from '../ProverbGame'
import { MAX_MS, makeQuestions } from '../logic'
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
const questions = makeQuestions(seeded(3))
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
const playAll = (wrongAt = -1) => {
  start()
  questions.forEach((q, i) => tap(i === wrongAt ? q.options.find((o) => o !== q.back)! : q.back))
}
const next = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: /^(다음 사람|결과 보기)$/ }))
}

test('규칙 띠·차례·시작 버튼이 보이고, 시작 전에는 문제가 보이지 않는다', () => {
  mount()
  expect(screen.getByText('속담 뒷부분 고르기. 느리면 벌칙')).toBeTruthy()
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
  next()
  playAll(1)
  expect(screen.getByText('4.00초')).toBeTruthy()
})

test('틀리면 다음 문제로 넘어가고 안내가 붙는다', () => {
  mount()
  start()
  tap(questions[0].options.find((o) => o !== questions[0].back)!)
  expect(screen.getByTestId('question').textContent).toBe(questions[1].front)
  expect(screen.getByTestId('progress').textContent).toContain('오답 +2초')
})

test('가장 오래 걸린 사람이 onFinish로 한 번', () => {
  const { onFinish } = mount()
  playAll()
  next()
  playAll(0)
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
