import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { FlagsGame } from '../FlagsGame'
import { ANSWERS, INPUT_LOCK_MS, LIMIT_MS, kindOf, makeQuestions, remix } from '../logic'
import type { Answer } from '../logic'
import { RECORD_END_MS } from '../../shared/timing'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))

const order = drawPieces(2, () => 0.5)
const seeded = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0
  return seed / 4294967296
}
const SEED = 21
// 컴포넌트와 같은 순서로 rng를 쓴다: 바탕 → 첫 사람 문제 → 둘째 사람 문제
const stream = seeded(SEED)
const base = makeQuestions(stream)
const questions = remix(base, stream)
const questions2 = remix(base, stream)
let clock = 0
const now = () => clock

beforeEach(() => {
  vi.useFakeTimers()
  clock = 0
})
afterEach(() => vi.useRealTimers())

const advance = (ms: number) =>
  act(() => {
    clock += ms
    vi.advanceTimersByTime(ms)
  })
const mount = (onFinish = vi.fn()) => {
  // 컴포넌트가 rng로 처음 만드는 것이 문제라, 같은 씨앗이면 위의 questions와 같다
  const view = render(<FlagsGame order={order} onFinish={onFinish} rng={seeded(SEED)} now={now} />)
  return { onFinish, ...view }
}
const labelOf = (a: Answer) => ANSWERS.find((x) => x.id === a)!.label
const press = (a: Answer) => fireEvent.pointerDown(screen.getByRole('button', { name: labelOf(a) }))
const wrongOf = (a: Answer): Answer => (a === 'stay' ? 'blueUp' : 'stay')
const pair = () => screen.getByTestId('flags-pair')
const start = () => {
  advance(500)
  fireEvent.click(screen.getByRole('button', { name: '시작' }))
}
const next = () => {
  advance(500)
  fireEvent.click(screen.getByRole('button', { name: /^(다음 사람|결과 보기)$/ }))
}
/** 문제마다 gap ms를 쓰며 열 문제를 모두 맞힌다 */
const solveAll = (gap: number, qs = questions) => {
  for (const q of qs) {
    advance(gap)
    press(q.answer)
  }
}

test('처음에는 두 깃발이 내려가 있고, 시작하면 첫 명령과 버튼 다섯 개가 나온다', () => {
  mount()
  expect(screen.getByText('말 그대로 깃발 움직이기 가장 느리면 벌칙')).toBeTruthy()
  expect(pair().dataset.blue).toBe('down')
  expect(pair().dataset.white).toBe('down')
  expect(screen.queryByTestId('flags-command')).toBeNull()
  start()
  expect(screen.getByTestId('flags-command').textContent).toBe(questions[0].text)
  expect(screen.getByTestId('flags-progress').textContent).toBe('1 / 10')
  for (const a of ANSWERS) expect(screen.getByRole('button', { name: a.label })).toBeTruthy()
})

test('맞히면 깃발이 그대로 움직이고 다음 명령으로 넘어간다', () => {
  mount()
  start()
  for (let i = 0; i < 4; i++) {
    advance(400)
    press(questions[i].answer)
    expect(pair().dataset.blue).toBe(questions[i].after.blue ? 'up' : 'down')
    expect(pair().dataset.white).toBe(questions[i].after.white ? 'up' : 'down')
    expect(screen.getByTestId('flags-command').textContent).toBe(questions[i + 1].text)
  }
  expect(screen.getByTestId('flags-progress').textContent).toBe('5 / 10')
})

test('틀리면 문제는 그대로이고 +1초가 잠깐 보인다', () => {
  mount()
  start()
  advance(400)
  press(wrongOf(questions[0].answer))
  expect(screen.getByTestId('flags-command').textContent).toBe(questions[0].text)
  expect(screen.getByTestId('flags-penalty').textContent).toBe('+1초')
  expect(pair().dataset.blue).toBe('down')
  expect(pair().dataset.white).toBe('down')
  advance(700)
  expect(screen.getByTestId('flags-penalty').textContent).toBe('')
})

test('문제가 바뀐 직후의 연타는 무시된다', () => {
  mount()
  start()
  advance(400)
  press(questions[0].answer)
  advance(INPUT_LOCK_MS - 1)
  press(wrongOf(questions[1].answer))
  expect(screen.getByTestId('flags-penalty').textContent).toBe('')
  expect(screen.getByTestId('flags-progress').textContent).toBe('2 / 10')
})

test('틀린 만큼 1초씩 더해지고, 느린 사람이 벌칙으로 한 번 불린다', () => {
  const { onFinish } = mount()
  start()
  solveAll(500)
  expect(screen.getByTestId('flags-status').textContent).toBe('5.00초')
  next()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[1].animalName)
  expect(pair().dataset.blue).toBe('down')
  expect(pair().dataset.white).toBe('down')
  start()
  advance(300)
  // 둘째 사람은 새 문제를 받는다(종류 구성은 같음)
  expect(screen.getByTestId('flags-command').textContent).toBe(questions2[0].text)
  expect(questions2.map((q) => q.text)).not.toEqual(questions.map((q) => q.text))
  expect(questions2.map(kindOf).sort()).toEqual(questions.map(kindOf).sort())
  press(wrongOf(questions2[0].answer))
  press(wrongOf(questions2[0].answer))
  solveAll(400, questions2)
  // 0.3초 + 0.4초 × 10 + 실수 2번
  expect(screen.getByTestId('flags-status').textContent).toBe('6.30초 (실수 2번 +2초)')
  next()
  const items = screen.getAllByRole('listitem')
  expect(items[1].textContent).toContain(pieceLabel(order[1]))
  advance(RECORD_END_MS)
  advance(5000)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[1])
})

test('30초가 지나면 남은 문제 수로 끝난다', () => {
  mount()
  start()
  advance(400)
  press(questions[0].answer)
  advance(LIMIT_MS)
  expect(screen.getByTestId('flags-status').textContent).toBe('30초 (9문제 남음)')
})

test('진행 중 언마운트하면 타이머가 남지 않고 onFinish도 없다', () => {
  const { onFinish, unmount } = mount()
  start()
  advance(400)
  press(wrongOf(questions[0].answer))
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  advance(LIMIT_MS * 2)
  expect(onFinish).not.toHaveBeenCalled()
})
