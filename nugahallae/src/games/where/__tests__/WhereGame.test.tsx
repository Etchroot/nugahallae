import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { WhereGame } from '../WhereGame'
import { ARROW_ON_MS, CELLS, DOT_MS, JUDGE_MS, LIMIT_MS, ROUNDS, STEP_MS, makeAllRoutes, watchMs } from '../logic'
import { RECORD_END_MS } from '../../shared/timing'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))

const seeded = (s: number) => () => {
  s = (s * 1664525 + 1013904223) % 4294967296
  return s / 4294967296
}
const order = drawPieces(3, () => 0.5)
// 사람마다 다른 문제
const all = makeAllRoutes(seeded(51), order.length)
const routes = all[0]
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
  const view = render(<WhereGame order={order} onFinish={onFinish} rng={seeded(51)} now={now} />)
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
const tapCell = (i: number) => fireEvent.pointerDown(screen.getByTestId(`where-cell-${i}`))
const play = (ms: number, wrongAt: number[] = [], who = 0) => {
  start()
  for (let q = 0; q < ROUNDS; q++) {
    advance(watchMs(all[who][q]))
    clock += ms
    tapCell(wrongAt.includes(q) ? (all[who][q].end + 1) % CELLS : all[who][q].end)
    advance(JUDGE_MS)
  }
}

test('규칙 띠·차례·시작 버튼, 칸 9개', () => {
  mount()
  expect(screen.getByText('화살표 따라가기 가장 느리면 벌칙')).toBeTruthy()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[0].animalName)
  expect(screen.getAllByLabelText(/^칸 \d$/)).toHaveLength(9)
})

test('시작 자리의 점이 사라진 뒤 화살표가 0.7초 간격으로 차례로 나온다', () => {
  mount()
  start()
  const r = routes[0]
  expect(screen.getByTestId(`where-cell-${r.start}`).contains(screen.getByTestId('where-dot'))).toBe(true)
  tapCell(r.end)
  advance(DOT_MS)
  expect(screen.queryByTestId('where-dot')).toBeNull()
  const seen: string[] = []
  for (let k = 0; k < r.moves.length; k++) {
    seen.push(screen.getByTestId('where-arrow').getAttribute('data-dir') ?? '')
    advance(ARROW_ON_MS)
    expect(screen.getByTestId('where-arrow').getAttribute('data-dir')).toBe('')
    advance(STEP_MS - ARROW_ON_MS)
  }
  expect(seen).toEqual(r.moves)
  expect(screen.getByTestId('where-status').textContent).toBe('1 / 4 · 마지막 자리 누르기')
})

test('답 고르는 시간만 재고, 틀리면 3초 추가', () => {
  mount()
  play(1000, [1])
  expect(screen.getByTestId('where-status').textContent).toBe('7.00초 (틀림 1)')
})

test('답을 고르지 않으면 8초 뒤 틀린 것으로 넘어간다', () => {
  mount()
  start()
  advance(watchMs(routes[0]))
  advance(LIMIT_MS)
  expect(screen.getByTestId('where-status').textContent).toBe('1 / 4 · 시간 초과 +3초')
  advance(JUDGE_MS)
  expect(screen.getByTestId('where-status').textContent).toBe('2 / 4 · 시작 자리 보기')
})

test('판정을 0.7초 따로 보여 주고 정답 칸을 표시한다(마지막 문제도)', () => {
  mount()
  start()
  for (let q = 0; q < ROUNDS; q++) {
    advance(watchMs(routes[q]))
    tapCell((routes[q].end + 1) % CELLS)
    expect(screen.getByTestId('where-status').textContent).toBe(`${q + 1} / 4 · 오답 +3초`)
    expect(screen.getByTestId(`where-cell-${routes[q].end}`).className).toContain('where-right')
    tapCell(routes[q].end) // 판정 중 입력은 무시
    advance(JUDGE_MS)
  }
  expect(screen.getByTestId('where-status').textContent).toBe('12.00초 (틀림 4)')
})

test('사람마다 문제가 달라 앞사람 답을 그대로 쓸 수 없다', () => {
  expect(all[1]).not.toEqual(all[0])
  expect(all[1].map((r) => r.moves.length)).toEqual(all[0].map((r) => r.moves.length))
  mount()
  play(500)
  next()
  start()
  expect(screen.getByTestId(`where-cell-${all[1][0].start}`).contains(screen.getByTestId('where-dot'))).toBe(true)
})

test('끝까지: 가장 오래 걸린 사람이 onFinish로 한 번', () => {
  const { onFinish } = mount()
  play(500) // 2.00
  next()
  play(1000, [], 1) // 4.00
  next()
  play(500, [0, 3], 2) // 8.00
  next()
  const items = screen.getAllByRole('listitem')
  expect(items[2].textContent).toContain(pieceLabel(order[2]))
  expect(screen.getByRole('status').textContent).toBe(`${pieceLabel(order[2])}\n8.00초로 가장 느림`)
  advance(RECORD_END_MS - 1)
  expect(onFinish).not.toHaveBeenCalled()
  advance(1)
  advance(5000)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[2])
})

test('진행 중 언마운트하면 타이머가 남지 않는다', () => {
  const { onFinish, unmount } = mount()
  start()
  advance(DOT_MS + STEP_MS)
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  advance(30000)
  expect(onFinish).not.toHaveBeenCalled()
})
