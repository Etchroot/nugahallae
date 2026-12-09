import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces } from '../../../domain/pieces'
import { SpotdiffGame } from '../SpotdiffGame'
import { CELLS, MAX_MS, makeBoards } from '../logic'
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
// 사람마다 판이 다르다: 게임과 같은 순서로 만들어 둔다
const boards = makeBoards(seeded(3), order.length)
const board = boards[0]
const sameOf = (who: number) =>
  Array.from({ length: CELLS }, (_, i) => i).filter((i) => !boards[who].diffs.includes(i))
const same = sameOf(0)
let clock = 0
const now = () => clock

beforeEach(() => {
  vi.useFakeTimers()
  clock = 0
})
afterEach(() => vi.useRealTimers())

const advance = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })
const mount = (onFinish = vi.fn()) => {
  const view = render(<SpotdiffGame order={order} onFinish={onFinish} rng={seeded(3)} now={now} />)
  return { onFinish, ...view }
}
const start = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: '시작' }))
}
const tap = (i: number, wait = 1000) => {
  clock += wait
  fireEvent.click(screen.getByTestId(`cell-${i}`))
}
const playAll = (misses = 0, who = 0) => {
  start()
  for (let k = 0; k < misses; k++) tap(sameOf(who)[k], 0)
  boards[who].diffs.forEach((i) => tap(i))
}
const next = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: /^(다음 사람|결과 보기)$/ }))
}

test('규칙 띠·차례·시작 버튼이 보이고, 시작 전에는 판이 보이지 않는다', () => {
  mount()
  expect(screen.getByText('다른 곳 세 군데 찾기 가장 느리면 벌칙')).toBeTruthy()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[0].animalName)
  expect(screen.queryByTestId('top-board')).toBeNull()
})

test('시작하면 위아래 4×4 판이 나오고 세 칸만 다르다', () => {
  mount()
  start()
  const top = [...screen.getByTestId('top-board').children].map((c) => c.textContent)
  const bottom = [...screen.getByTestId('bottom-board').children].map((c) => c.textContent)
  expect(top).toEqual(board.top)
  expect(bottom).toEqual(board.bottom)
  expect(top.filter((e, i) => e !== bottom[i])).toHaveLength(3)
})

test('다른 칸을 누르면 양쪽 판에 표시되고, 다시 눌러도 변화가 없다', () => {
  mount()
  start()
  tap(board.diffs[0])
  expect(screen.getByTestId(`cell-${board.diffs[0]}`).className).toContain('spotdiff-found')
  expect(screen.getByTestId('top-board').children[board.diffs[0]].className).toContain('spotdiff-found')
  expect(screen.getByTestId('progress').textContent).toContain('찾은 곳 1 / 3')
  tap(board.diffs[0])
  expect(screen.getByTestId('progress').textContent).toContain('찾은 곳 1 / 3')
  expect(screen.getByTestId('progress').textContent).not.toContain('+1초')
})

test('같은 칸을 누르면 1초가 더해지고 그 칸이 표시된다', () => {
  mount()
  start()
  tap(same[0])
  expect(screen.getByTestId(`cell-${same[0]}`).className).toContain('spotdiff-miss')
  expect(screen.getByTestId('progress').textContent).toContain('오답 +1초')
  expect(screen.getByTestId('progress').textContent).toContain('2.0초')
})

test('세 군데를 다 찾으면 걸린 시간(벌점 포함)이 기록된다', () => {
  mount()
  playAll()
  expect(screen.getByText('3.00초')).toBeTruthy()
  expect(screen.getByText('세 군데 모두 찾음')).toBeTruthy()
  next()
  playAll(2, 1)
  expect(screen.getByText('5.00초')).toBeTruthy()
})

test('다음 사람에게는 다른 판이 나온다', () => {
  mount()
  expect(boards[1].bottom).not.toEqual(boards[0].bottom)
  expect(boards[1].diffs).not.toEqual(boards[0].diffs)
  playAll()
  next()
  start()
  const bottom = [...screen.getByTestId('bottom-board').children].map((c) => c.textContent)
  expect(bottom).toEqual(boards[1].bottom)
})

test('가장 오래 걸린 사람이 onFinish로 한 번', () => {
  const { onFinish } = mount()
  playAll(1)
  next()
  playAll(0, 1)
  next()
  const items = screen.getAllByRole('listitem')
  expect(items[1].className).toContain('rg-lose')
  expect(items[1].textContent).toContain(order[0].animalName)
  expect(screen.getByRole('status').textContent).toContain('4.00초로 가장 느림')
  advance(RECORD_END_MS - 1)
  expect(onFinish).not.toHaveBeenCalled()
  advance(1)
  advance(5000)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[0])
})

test('40초가 지나면 저절로 끝난다', () => {
  mount()
  start()
  tap(board.diffs[0])
  clock += MAX_MS
  advance(100)
  expect(screen.getByText('40.00초')).toBeTruthy()
  expect(screen.getByText('시간 종료')).toBeTruthy()
  expect(screen.queryByTestId('bottom-board')).toBeNull()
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
