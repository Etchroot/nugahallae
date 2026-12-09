import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { OddoneGame } from '../OddoneGame'
import { LIMIT_MS, ROUNDS, makeRounds } from '../logic'
import { RECORD_END_MS } from '../../shared/timing'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))

const seeded = (s: number) => () => {
  s = (s * 1664525 + 1013904223) % 4294967296
  return s / 4294967296
}
const order = drawPieces(3, () => 0.5)
const genRng = seeded(71)
const allRounds = order.map(() => makeRounds(genRng))
const rounds = allRounds[0]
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
  const view = render(<OddoneGame order={order} onFinish={onFinish} rng={seeded(71)} now={now} />)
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
const tapCell = (i: number) => fireEvent.pointerDown(screen.getByTestId(`oddone-cell-${i}`))
const play = (ms: number, missAt: number[] = [], who = 0) => {
  const rounds = allRounds[who]
  start()
  for (let q = 0; q < ROUNDS; q++) {
    advance(ms)
    if (missAt.includes(q)) tapCell((rounds[q].oddIndex + 1) % (rounds[q].size * rounds[q].size))
    tapCell(rounds[q].oddIndex)
  }
}

test('규칙 띠·차례·시작 버튼', () => {
  mount()
  expect(screen.getByText('밝기가 다른 하나 찾기 느리면 벌칙')).toBeTruthy()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[0].animalName)
  expect(screen.getByRole('button', { name: '시작' })).toBeTruthy()
})

test('격자가 3×3에서 시작해 커지고, 한 칸만 색이 다르다', () => {
  mount()
  start()
  expect(screen.getAllByLabelText(/^네모 \d+$/)).toHaveLength(9)
  const colors = screen.getAllByLabelText(/^네모 \d+$/).map((el) => el.style.background)
  expect(new Set(colors).size).toBe(2)
  for (let q = 0; q < 3; q++) tapCell(rounds[q].oddIndex)
  expect(screen.getAllByLabelText(/^네모 \d+$/)).toHaveLength(16)
  for (let q = 3; q < 6; q++) tapCell(rounds[q].oddIndex)
  expect(screen.getAllByLabelText(/^네모 \d+$/)).toHaveLength(25)
})

test('다른 칸을 누르면 1초가 더해지고 같은 문제가 이어진다', () => {
  mount()
  start()
  advance(500)
  tapCell((rounds[0].oddIndex + 1) % 9)
  expect(screen.getByTestId('oddone-status').textContent).toBe('1 / 8 · 오답 +1초')
  tapCell(rounds[0].oddIndex)
  expect(screen.getByTestId('oddone-status').textContent).toBe('2 / 8')
  for (let q = 1; q < ROUNDS; q++) tapCell(rounds[q].oddIndex)
  expect(screen.getByTestId('oddone-record').textContent).toBe('1.50초')
})

test('6초 동안 못 찾으면 1초가 더해지고 다음 문제로 넘어간다', () => {
  mount()
  start()
  advance(LIMIT_MS)
  expect(screen.getByTestId('oddone-status').textContent).toBe('2 / 8 · 시간 초과 +1초')
  for (let q = 1; q < ROUNDS; q++) tapCell(rounds[q].oddIndex)
  expect(screen.getByTestId('oddone-record').textContent).toBe('7.00초')
})

test('끝까지: 가장 오래 걸린 사람이 onFinish로 한 번', () => {
  const { onFinish } = mount()
  play(500) // 4.00
  next()
  play(250, [], 1) // 2.00
  next()
  play(500, [2, 5], 2) // 6.00
  next()
  const items = screen.getAllByRole('listitem')
  expect(items[2].textContent).toContain(pieceLabel(order[2]))
  expect(items[2].textContent).toContain('6.00초 (+2초)')
  expect(screen.getByRole('status').textContent).toBe(`${pieceLabel(order[2])}\n6.00초, 가장 오래 걸림`)
  advance(RECORD_END_MS - 1)
  expect(onFinish).not.toHaveBeenCalled()
  advance(1)
  advance(5000)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[2])
})

test('사람마다 다른 칸 위치·색이 나오고, 칸 수와 밝기 차이는 같다', () => {
  expect(allRounds[1].map((r) => r.oddIndex)).not.toEqual(allRounds[0].map((r) => r.oddIndex))
  expect(allRounds[1].map((r) => r.hue)).not.toEqual(allRounds[0].map((r) => r.hue))
  expect(allRounds[1].map((r) => [r.size, Math.abs(r.oddLight - r.light)])).toEqual(
    allRounds[0].map((r) => [r.size, Math.abs(r.oddLight - r.light)]),
  )
  mount()
  play(100)
  next()
  start()
  // 둘째 사람의 첫 문제는 둘째 사람 몫으로 뽑은 칸이 정답
  tapCell(allRounds[1][0].oddIndex)
  expect(screen.getByTestId('oddone-status').textContent).toBe('2 / 8')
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
