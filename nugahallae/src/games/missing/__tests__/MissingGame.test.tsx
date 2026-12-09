import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { MissingGame } from '../MissingGame'
import { LIMIT_MS, QUESTIONS, SHOW_MS, makeQuestionSets } from '../logic'
import { RECORD_END_MS } from '../../shared/timing'
import { getResultDetail } from '../../shared/resultDetail'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))

const seeded = (s: number) => () => {
  s = (s * 1664525 + 1013904223) % 4294967296
  return s / 4294967296
}
const order = drawPieces(3, () => 0.5)
const sets = makeQuestionSets(seeded(31), order.length)
const qs = sets[0]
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
  const view = render(<MissingGame order={order} onFinish={onFinish} rng={seeded(31)} now={now} />)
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
const pick = (q: number, right: boolean, who = 0) => {
  const cur = sets[who][q]
  const k = cur.options.findIndex((o) => (o === cur.gone) === right)
  fireEvent.pointerDown(screen.getByTestId(`missing-opt-${k}`))
}
/** 문제마다 ms씩 걸려 답한다. wrongAt에 든 문제는 틀린다 */
const play = (ms: number, wrongAt: number[] = [], who = 0) => {
  start()
  for (let q = 0; q < QUESTIONS; q++) {
    advance(SHOW_MS)
    clock += ms
    pick(q, !wrongAt.includes(q), who)
  }
}

test('규칙 띠·차례·시작 버튼', () => {
  mount()
  expect(screen.getByText(/사라진 그림 찾기\s+느리면 벌칙/)).toBeTruthy()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[0].animalName)
  expect(screen.getByRole('button', { name: '시작' })).toBeTruthy()
})

test('6개를 2초 보여 준 뒤 5개와 보기가 나오고, 보는 동안의 입력은 무시된다', () => {
  mount()
  start()
  expect(screen.getByTestId('missing-tray').textContent).toBe(qs[0].shown.join(''))
  pick(0, true)
  advance(SHOW_MS - 1)
  expect(screen.getByTestId('missing-status').textContent).toContain('그림 기억하기')
  advance(1)
  expect(screen.getByTestId('missing-tray').textContent).toBe(qs[0].after.join(''))
  expect(screen.getByTestId('missing-status').textContent).toBe('1 / 5 · 사라진 그림 선택')
})

test('보는 시간은 빼고 답 고르는 시간만 잰다. 틀리면 2초 추가', () => {
  mount()
  play(1000, [2])
  expect(screen.getByTestId('missing-record').textContent).toBe('7.00초')
  expect(screen.getByText('틀린 문제 1개')).toBeTruthy()
})

test('답을 고르지 않으면 8초 뒤 틀린 것으로 넘어간다', () => {
  mount()
  start()
  advance(SHOW_MS)
  advance(LIMIT_MS)
  expect(screen.getByTestId('missing-status').textContent).toBe('2 / 5 · 시간 초과 +2초')
  for (let q = 1; q < QUESTIONS; q++) {
    advance(SHOW_MS)
    pick(q, true)
  }
  expect(screen.getByTestId('missing-record').textContent).toBe('10.00초')
})

test('끝까지: 가장 오래 걸린 사람이 onFinish로 한 번', () => {
  const { onFinish } = mount()
  play(1000) // 5.00
  next()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[1].animalName)
  play(1000, [0], 1) // 7.00
  next()
  play(500, [], 2) // 2.50
  expect(screen.queryByRole('button', { name: /다음 사람/ })).toBeNull()
  next()
  const items = screen.getAllByRole('listitem')
  expect(items[2].textContent).toContain(pieceLabel(order[1]))
  expect(items[2].textContent).toContain('7.00초 (틀림 1)')
  expect(screen.getByRole('status').textContent).toBe(`${pieceLabel(order[1])}\n7.00초, 가장 오래 걸림`)
  expect(getResultDetail().reason).toBe('7.00초, 가장 오래 걸림')
  advance(RECORD_END_MS - 1)
  expect(onFinish).not.toHaveBeenCalled()
  advance(1)
  advance(5000)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[1])
})

test('진행 중 언마운트하면 타이머가 남지 않는다', () => {
  const { onFinish, unmount } = mount()
  start()
  advance(SHOW_MS)
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  advance(30000)
  expect(onFinish).not.toHaveBeenCalled()
})

test('사람마다 문제가 다르다(앞사람이 누른 자리를 베낄 수 없다)', () => {
  mount()
  play(1000)
  next()
  start()
  expect(screen.getByTestId('missing-tray').textContent).toBe(sets[1][0].shown.join(''))
  expect(sets[1].map((q) => q.shown.join(''))).not.toEqual(sets[0].map((q) => q.shown.join('')))
  expect(sets[1]).toHaveLength(QUESTIONS)
})
