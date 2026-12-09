import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces } from '../../../domain/pieces'
import { RpsorderGame, ANSWER_LOCK_MS } from '../RpsorderGame'
import { HANDS, MAX_MS, ORDER_TEXT, answerFor, makeQuestions } from '../logic'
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
// 사람마다 새 문제: 같은 rng를 이어 써서 차례대로 뽑는다
const setRng = seeded(3)
const sets = order.map(() => makeQuestions(setRng))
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
  const view = render(<RpsorderGame order={order} onFinish={onFinish} rng={seeded(3)} now={now} />)
  return { onFinish, ...view }
}
const start = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: '시작' }))
}
const tap = (hand: number, wait = 300) => {
  clock += wait
  fireEvent.click(screen.getByRole('button', { name: HANDS[hand].name }))
}
/** 모두 맞히며 끝까지. wrongAt 번째 문제만 일부러 틀린다 */
const playAll = (wrongAt = -1, person = 0) => {
  start()
  sets[person].forEach((q, i) => {
    const right = answerFor(q)
    tap(i === wrongAt ? (right + 1) % 3 : right)
  })
}
const next = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: /^(다음 사람|결과 보기)$/ }))
}

test('규칙 띠·차례·시작 버튼이 보이고, 시작 전에는 문제가 보이지 않는다', () => {
  mount()
  expect(screen.getByText('지시에 맞는 손 고르기 가장 느리면 벌칙')).toBeTruthy()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[0].animalName)
  expect(screen.getByRole('button', { name: '시작' })).toBeTruthy()
  expect(screen.queryByTestId('question')).toBeNull()
})

test('시작하면 손과 지시, 버튼 3개가 나온다', () => {
  mount()
  start()
  const card = screen.getByTestId('question')
  expect(card.textContent).toContain(HANDS[questions[0].hand].name)
  expect(card.textContent).toContain(ORDER_TEXT[questions[0].order])
  for (const h of HANDS) expect(screen.getByRole('button', { name: h.name })).toBeTruthy()
  expect(screen.getByTestId('progress').textContent).toContain('1 / 10')
})

test('다 맞히면 걸린 시간이 기록되고, 틀리면 3초가 더해진다', () => {
  mount()
  playAll()
  expect(screen.getByText('3.00초')).toBeTruthy()
  expect(screen.getByTestId('done-note').textContent).toBe('')
  next()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[1].animalName)
  playAll(4, 1)
  expect(screen.getByText('6.00초')).toBeTruthy()
  expect(screen.getByTestId('done-note').textContent).toBe('오답 1번 +3초')
})

test('틀리면 다음 문제로 넘어가고 안내가 붙는다', () => {
  mount()
  start()
  tap((answerFor(questions[0]) + 1) % 3)
  expect(screen.getByTestId('progress').textContent).toContain('2 / 10')
  expect(screen.getByTestId('progress').textContent).toContain('오답 +3초')
})

test('연달아 누른 두 번째 입력(150ms 안)은 무시된다', () => {
  mount()
  start()
  tap(answerFor(questions[0]))
  tap(answerFor(questions[1]), ANSWER_LOCK_MS - 1)
  expect(screen.getByTestId('progress').textContent).toContain('2 / 10')
  tap(answerFor(questions[1]), 1)
  expect(screen.getByTestId('progress').textContent).toContain('3 / 10')
})

test('가장 오래 걸린 사람이 onFinish로 한 번', () => {
  const { onFinish } = mount()
  playAll(2)
  next()
  playAll(-1, 1)
  expect(screen.queryByRole('button', { name: '다음 사람' })).toBeNull()
  next()
  const items = screen.getAllByRole('listitem')
  expect(items[1].className).toContain('rg-lose')
  expect(items[1].textContent).toContain(order[0].animalName)
  expect(screen.getByRole('status').textContent).toContain('6.00초로 가장 느림')
  advance(RECORD_END_MS - 1)
  expect(onFinish).not.toHaveBeenCalled()
  advance(1)
  advance(5000)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[0])
})

test('상한 시간이 지나면 저절로 끝난다', () => {
  mount()
  start()
  clock += MAX_MS
  advance(100)
  expect(screen.getByText('30.00초')).toBeTruthy()
  expect(screen.getByText('시간 종료')).toBeTruthy()
  expect(screen.queryByTestId('question')).toBeNull()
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

test('사람마다 문제가 다르다', () => {
  mount()
  const seen: string[] = []
  for (const person of [0, 1]) {
    start()
    let text = ''
    sets[person].forEach((q) => {
      text += screen.getByTestId('question').textContent
      tap(answerFor(q))
    })
    seen.push(text)
    if (person === 0) next()
  }
  expect(sets[0]).not.toEqual(sets[1])
  expect(seen[0]).not.toBe(seen[1])
})

test('한 버튼만 연타하면 다 맞힌 사람보다 느리다', () => {
  mount()
  start()
  const wrong = questions.filter((q) => answerFor(q) !== 1).length
  questions.forEach(() => tap(1, 170))
  expect(wrong).toBeGreaterThan(3)
  expect(screen.getByTestId('done-note').textContent).toBe(`오답 ${wrong}번 +${wrong * 3}초`)
})
