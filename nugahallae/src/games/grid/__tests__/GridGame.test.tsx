import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { GridGame } from '../GridGame'
import { LIMIT_MS, REVEAL_MS, ROUNDS, SHOW_MS, makePatternSets } from '../logic'
import { RECORD_END_MS } from '../../shared/timing'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))

const seeded = (s: number) => () => {
  s = (s * 1664525 + 1013904223) % 4294967296
  return s / 4294967296
}
const order = drawPieces(3, () => 0.5)
const sets = makePatternSets(seeded(41), 3)
let who = 0
let clock = 0
const now = () => clock

beforeEach(() => {
  vi.useFakeTimers()
  clock = 0
  who = 0
})
afterEach(() => vi.useRealTimers())

const advance = (ms: number) => {
  clock += ms
  act(() => { vi.advanceTimersByTime(ms) })
}
const mount = (onFinish = vi.fn()) => {
  const view = render(<GridGame order={order} onFinish={onFinish} rng={seeded(41)} now={now} />)
  return { onFinish, ...view }
}
const cell = (i: number) => screen.getByTestId(`grid-cell-${i}`)
const tapCell = (i: number) => fireEvent.pointerDown(cell(i))
const click = (name: string | RegExp) => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name }))
}
const filled = (q: number) => sets[who][q].flatMap((on, i) => (on ? [i] : []))
const blank = (q: number) => sets[who][q].flatMap((on, i) => (on ? [] : [i]))
/** 문제마다 skip개를 빠뜨리고 extra개를 잘못 칠한다 */
const play = (skip: number, extra: number) => {
  click('시작')
  for (let q = 0; q < ROUNDS; q++) {
    advance(SHOW_MS)
    filled(q).slice(skip).forEach(tapCell)
    blank(q).slice(0, extra).forEach(tapCell)
    click('확정')
    advance(REVEAL_MS)
  }
}

test('규칙 띠·차례·시작 버튼, 칸 16개', () => {
  mount()
  expect(screen.getByText('칠해진 칸 외우기 많이 틀리면 벌칙')).toBeTruthy()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[0].animalName)
  expect(screen.getAllByLabelText(/^칸 \d+$/)).toHaveLength(16)
})

test('1.5초 보여 준 뒤 지워지고, 눌러 칠하고 다시 눌러 지운다', () => {
  mount()
  click('시작')
  const on = filled(0)[0]
  expect(cell(on).className).toContain('grid-on')
  tapCell(blank(0)[0])
  expect(cell(blank(0)[0]).className).not.toContain('grid-on')
  advance(SHOW_MS)
  expect(cell(on).className).not.toContain('grid-on')
  tapCell(on)
  expect(cell(on).className).toContain('grid-on')
  tapCell(on)
  expect(cell(on).className).not.toContain('grid-on')
})

test('정하면 틀린 칸 수와 정답을 견줘 보여 준다', () => {
  mount()
  click('시작')
  advance(SHOW_MS)
  filled(0).slice(1).forEach(tapCell)
  tapCell(blank(0)[0])
  click('확정')
  expect(screen.getByTestId('grid-status').textContent).toBe('1 / 3 · 틀린 칸 2개')
  expect(cell(filled(0)[0]).className).toContain('grid-missed')
  expect(cell(blank(0)[0]).className).toContain('grid-wrong')
  advance(REVEAL_MS)
  expect(screen.getByTestId('grid-status').textContent).toBe('2 / 3 · 잘 보기')
})

test('10초 안에 정하지 않으면 칠한 대로 정해진다', () => {
  mount()
  click('시작')
  advance(SHOW_MS)
  filled(0).forEach(tapCell)
  advance(LIMIT_MS)
  expect(screen.getByTestId('grid-status').textContent).toBe('1 / 3 · 모두 맞힘')
})

test('칠하는 동안 남은 시간을 보여 준다', () => {
  mount()
  click('시작')
  advance(SHOW_MS)
  expect(screen.getByTestId('grid-status').textContent).toBe('1 / 3 · 칠하기 · 10초')
  advance(3000)
  expect(screen.getByTestId('grid-status').textContent).toBe('1 / 3 · 칠하기 · 7초')
})

test('사람마다 무늬가 다르고 칠해진 칸 수는 같다', () => {
  mount()
  expect(sets[0][0]).not.toEqual(sets[1][0])
  play(0, 0)
  click(/다음 사람/)
  who = 1
  click('시작')
  filled(0).forEach((i) => expect(cell(i).className).toContain('grid-on'))
  blank(0).forEach((i) => expect(cell(i).className).not.toContain('grid-on'))
})

test('끝까지: 틀린 칸 합이 가장 큰 사람이 onFinish로 한 번', () => {
  const { onFinish } = mount()
  play(0, 0) // 0
  expect(screen.getByTestId('grid-status').textContent).toBe('틀린 칸 0개')
  click(/다음 사람/)
  who = 1
  play(1, 1) // 6
  click(/다음 사람/)
  who = 2
  play(1, 0) // 3
  click('결과 보기')
  const items = screen.getAllByRole('listitem')
  expect(items[2].textContent).toContain(pieceLabel(order[1]))
  expect(items[2].textContent).toContain('틀린 칸 6개')
  expect(screen.getByRole('status').textContent).toBe(`${pieceLabel(order[1])}\n틀린 칸 6개로 가장 많음`)
  advance(RECORD_END_MS - 1)
  expect(onFinish).not.toHaveBeenCalled()
  advance(1)
  advance(5000)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[1])
})

test('진행 중 언마운트하면 타이머가 남지 않는다', () => {
  const { onFinish, unmount } = mount()
  click('시작')
  advance(SHOW_MS)
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  advance(30000)
  expect(onFinish).not.toHaveBeenCalled()
})
