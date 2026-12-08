import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces } from '../../../domain/pieces'
import { ScrambleGame } from '../ScrambleGame'
import { MAX_MS, makePuzzles } from '../logic'
import type { Puzzle } from '../logic'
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
const puzzles = makePuzzles(seeded(3))
let clock = 0
const now = () => clock

beforeEach(() => {
  vi.useFakeTimers()
  clock = 0
})
afterEach(() => vi.useRealTimers())

const advance = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })
const mount = (onFinish = vi.fn()) => {
  const view = render(<ScrambleGame order={order} onFinish={onFinish} rng={seeded(3)} now={now} />)
  return { onFinish, ...view }
}
const start = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: '시작' }))
}
/** 낱말을 만드는 타일 번호 순서 */
const solution = (p: Puzzle) => {
  const used = new Set<number>()
  return Array.from(p.word).map((ch) => {
    const i = p.tiles.findIndex((t, k) => t === ch && !used.has(k))
    used.add(i)
    return i
  })
}
const tile = (i: number) => fireEvent.click(screen.getByTestId(`tile-${i}`))
/** 한 낱말에 1초씩 써서 맞힌다 */
const solve = (p: Puzzle) => {
  clock += 1000
  solution(p).forEach(tile)
}
/** 섞여 나온 순서 그대로 눌러서 틀린다 */
const fail = (p: Puzzle) => p.tiles.forEach((_, i) => tile(i))
const playAll = (misses = 0) => {
  start()
  for (let k = 0; k < misses; k++) fail(puzzles[0])
  puzzles.forEach(solve)
}
const next = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: /^(다음 사람|결과 보기)$/ }))
}
const slotsText = () => [...screen.getByTestId('slots').children].map((c) => c.textContent).join('')

test('규칙 띠·차례·시작 버튼이 보이고, 시작 전에는 글자가 보이지 않는다', () => {
  mount()
  expect(screen.getByText('글자 눌러 낱말 만들기. 가장 느리면 벌칙')).toBeTruthy()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[0].animalName)
  expect(screen.queryByTestId('tiles')).toBeNull()
})

test('시작하면 섞인 타일이 나오고, 원래 낱말과 순서가 다르다', () => {
  mount()
  start()
  const shownTiles = [...screen.getByTestId('tiles').children].map((c) => c.textContent)
  expect(shownTiles).toEqual(puzzles[0].tiles)
  expect(shownTiles.join('')).not.toBe(puzzles[0].word)
  expect(slotsText()).toBe('')
})

test('타일을 누르면 위 칸으로 올라가고, 위 칸을 누르면 되돌아간다', () => {
  mount()
  start()
  const [a, b] = solution(puzzles[0])
  tile(a)
  tile(b)
  expect(slotsText()).toBe(puzzles[0].word.slice(0, 2))
  expect((screen.getByTestId(`tile-${a}`) as HTMLButtonElement).disabled).toBe(true)
  tile(a) // 이미 올린 타일은 다시 올라가지 않는다
  expect(slotsText()).toBe(puzzles[0].word.slice(0, 2))
  fireEvent.click(screen.getByTestId('slot-0'))
  expect(slotsText()).toBe(puzzles[0].word.slice(1, 2))
  expect((screen.getByTestId(`tile-${a}`) as HTMLButtonElement).disabled).toBe(false)
  expect((screen.getByTestId(`tile-${b}`) as HTMLButtonElement).disabled).toBe(true)
})

test('맞으면 다음 낱말로, 틀리면 타일이 모두 돌아가고 1초가 더해진다', () => {
  mount()
  start()
  fail(puzzles[0])
  expect(slotsText()).toBe('')
  expect(screen.getByTestId('progress').textContent).toContain('1 / 4')
  expect(screen.getByTestId('progress').textContent).toContain('오답 +1초')
  expect(document.querySelectorAll('.scramble-used')).toHaveLength(0)
  solve(puzzles[0])
  expect(screen.getByTestId('progress').textContent).toContain('2 / 4')
  expect([...screen.getByTestId('tiles').children].map((c) => c.textContent)).toEqual(puzzles[1].tiles)
})

test('네 낱말을 다 만들면 걸린 시간(벌점 포함)이 기록된다', () => {
  mount()
  playAll()
  expect(screen.getByText('4.00초')).toBeTruthy()
  next()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[1].animalName)
  playAll(2)
  expect(screen.getByText('6.00초')).toBeTruthy()
})

test('가장 오래 걸린 사람이 onFinish로 한 번', () => {
  const { onFinish } = mount()
  playAll(1)
  next()
  playAll()
  next()
  const items = screen.getAllByRole('listitem')
  expect(items[1].className).toContain('rg-lose')
  expect(items[1].textContent).toContain(order[0].animalName)
  expect(screen.getByRole('status').textContent).toContain('5.00초로 가장 느림')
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
  expect(screen.getByText('40.00초')).toBeTruthy()
  expect(screen.getByText('시간 종료')).toBeTruthy()
  expect(screen.queryByTestId('tiles')).toBeNull()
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
