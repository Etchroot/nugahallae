import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces } from '../../../domain/pieces'
import { OxGame, ANSWER_LOCK_MS } from '../OxGame'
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
  const view = render(<OxGame order={order} onFinish={onFinish} rng={seeded(3)} now={now} />)
  return { onFinish, ...view }
}
const start = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: '시작' }))
}
const tap = (value: boolean, wait = 400) => {
  clock += wait
  fireEvent.click(screen.getByRole('button', { name: value ? 'O 맞아요' : 'X 틀려요' }))
}
/** wrong개만 틀리고 나머지는 맞힌다 */
const playAll = (wrong = 0, wait = 400, who = 0) => {
  start()
  sets[who].forEach((s, i) => tap(i < wrong ? !s.answer : s.answer, wait))
}
const next = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: /^(다음 사람|결과 보기)$/ }))
}

test('규칙 띠·차례·시작 버튼이 보이고, 시작 전에는 문장이 보이지 않는다', () => {
  mount()
  expect(screen.getByText('맞으면 O, 틀리면 X 적게 맞히거나 느리면 벌칙')).toBeTruthy()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[0].animalName)
  expect(screen.queryByTestId('question')).toBeNull()
})

test('시작하면 문장과 O·X 버튼이 나오고, 답하면 다음 문장으로 간다', () => {
  mount()
  start()
  expect(screen.getByTestId('question').textContent).toBe(questions[0].text)
  tap(questions[0].answer)
  expect(screen.getByTestId('question').textContent).toBe(questions[1].text)
  expect(screen.getByTestId('progress').textContent).toContain('앞 문제 정답')
  tap(!questions[1].answer)
  expect(screen.getByTestId('progress').textContent).toContain('앞 문제 오답')
  expect(screen.getByTestId('progress').textContent).toContain('3 / 5')
})

test('다 풀면 맞힌 개수와 시간이 나온다', () => {
  mount()
  playAll(2)
  expect(screen.getByText('5개 중 3개')).toBeTruthy()
  expect(screen.getByText('2.00초 걸림')).toBeTruthy()
})

test('연달아 누른 두 번째 입력(150ms 안)은 무시된다', () => {
  mount()
  start()
  tap(questions[0].answer)
  tap(questions[1].answer, ANSWER_LOCK_MS - 1)
  expect(screen.getByTestId('progress').textContent).toContain('2 / 5')
})

test('정답이 가장 적은 사람이 onFinish로 한 번(빨리 풀었어도)', () => {
  const { onFinish } = mount()
  playAll(0, 2000)
  next()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[1].animalName)
  playAll(1, 300, 1)
  next()
  const items = screen.getAllByRole('listitem')
  expect(items[1].className).toContain('rg-lose')
  expect(items[1].textContent).toContain(order[1].animalName)
  expect(items[1].textContent).toContain('4개 맞힘 · 1.50초')
  expect(screen.getByRole('status').textContent).toContain('정답 4개, 가장 적음')
  advance(RECORD_END_MS - 1)
  expect(onFinish).not.toHaveBeenCalled()
  advance(1)
  advance(5000)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[1])
})

test('정답 수가 같으면 오래 걸린 사람이 벌칙', () => {
  const { onFinish } = mount()
  playAll(1, 300)
  next()
  playAll(1, 900, 1)
  next()
  expect(screen.getByRole('status').textContent).toContain('정답 4개 동점, 가장 느림')
  advance(RECORD_END_MS)
  expect(onFinish).toHaveBeenCalledWith(order[1])
})

test('둘째 사람은 첫 사람과 다른 문제를 푼다', () => {
  mount()
  playAll()
  next()
  start()
  expect(screen.getByTestId('question').textContent).toBe(sets[1][0].text)
  expect(sets[0].map((s) => s.text)).not.toContain(sets[1][0].text)
})

test('상한 시간이 지나면 저절로 끝나고 남은 문제는 틀린 것으로 친다', () => {
  mount()
  start()
  tap(questions[0].answer)
  clock += MAX_MS
  advance(100)
  expect(screen.getByText('5개 중 1개')).toBeTruthy()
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
