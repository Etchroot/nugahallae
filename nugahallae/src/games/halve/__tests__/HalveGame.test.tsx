import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { HalveGame } from '../HalveGame'
import { cutResult, makePolygon, makePolygons, pctText, pointsAttr } from '../logic'
import { RECORD_END_MS } from '../../shared/timing'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))

const order = drawPieces(2, () => 0.5)
// rng 0.5 → 좌우 대칭인 육각형(가운데 x = 150)
const shape = makePolygon(() => 0.5)
let clock = 0
const now = () => clock

beforeEach(() => {
  vi.useFakeTimers()
  clock = 0
})
afterEach(() => vi.useRealTimers())

const advance = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })
const mount = (onFinish = vi.fn()) => {
  render(<HalveGame order={order} onFinish={onFinish} rng={() => 0.5} now={now} />)
  return onFinish
}
const board = () => screen.getByTestId('halve-board')
/** 테스트 환경에서는 화면 좌표가 그대로 판 좌표 */
const stroke = (x1: number, y1: number, x2: number, y2: number) => {
  fireEvent.pointerDown(board(), { pointerId: 1, clientX: x1, clientY: y1 })
  fireEvent.pointerMove(board(), { pointerId: 1, clientX: (x1 + x2) / 2, clientY: (y1 + y2) / 2 })
  fireEvent.pointerUp(board(), { pointerId: 1, clientX: x2, clientY: y2 })
}
const next = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: /^(다음 사람|결과 보기)$/ }))
}
const ratio = () => screen.getByTestId('halve-ratio').textContent
const note = () => screen.getByTestId('halve-note').textContent

test('규칙 띠·차례·도형·안내가 보인다', () => {
  mount()
  expect(screen.getByText('반반에서 가장 벗어나면 벌칙')).toBeTruthy()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[0].animalName)
  expect(screen.getByTestId('halve-shape').getAttribute('points')!.split(' ')).toHaveLength(shape.length)
  expect(note()).toBe('선을 한 번 그어 반으로 나누기')
  expect(screen.queryByRole('button')).toBeNull()
})

test('도형을 지나지 않는 선·너무 짧은 선은 다시 긋는다', () => {
  mount()
  stroke(5, 5, 60, 5)
  expect(note()).toBe('도형을 지나가게 다시 긋기')
  expect(ratio()).toBe('')
  stroke(150, 150, 155, 155)
  expect(note()).toBe('선을 더 길게 긋기')
  expect(screen.queryByTestId('halve-part')).toBeNull()
  expect(screen.getByTestId('halve-shape')).toBeTruthy()
})

test('선을 그으면 두 조각의 비율이 나오고, 반반에서 가장 먼 사람이 벌칙', () => {
  const onFinish = mount()
  stroke(150, 10, 150, 290)
  expect(ratio()).toBe('50.0% : 50.0%')
  expect(screen.getAllByTestId('halve-part')).toHaveLength(2)
  expect(screen.getAllByTestId('halve-part')[0].getAttribute('fill')).toBe(order[0].color)
  // 한 번 자른 뒤에는 다시 그을 수 없다
  stroke(100, 10, 100, 290)
  expect(ratio()).toBe('50.0% : 50.0%')
  next()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[1].animalName)
  expect(ratio()).toBe('')
  expect(screen.getByTestId('halve-shape')).toBeTruthy()
  const expected = cutResult(shape, { x: 110, y: 40 }, { x: 115, y: 260 })!
  expect(expected.diff).toBeGreaterThan(5)
  stroke(110, 40, 115, 260)
  expect(ratio()).toBe(pctText(expected.pct))
  expect(screen.queryByRole('button', { name: '다음 사람' })).toBeNull()
  next()
  const items = screen.getAllByRole('listitem')
  expect(items[0].textContent).toContain('50.0% : 50.0%')
  expect(items[1].textContent).toContain(pieceLabel(order[1]))
  expect(items[1].className).toContain('rg-lose')
  expect(screen.getByRole('status').textContent).toContain(`${pctText(expected.pct)}로 반반에서 가장 벗어남`)
  advance(RECORD_END_MS - 1)
  expect(onFinish).not.toHaveBeenCalled()
  advance(5000)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[1])
})

test('다음 사람은 새 도형을 자른다', () => {
  const seeded = (s: number) => () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
  const shapes = makePolygons(seeded(7), 2)
  render(<HalveGame order={order} onFinish={vi.fn()} rng={seeded(7)} now={now} />)
  expect(screen.getByTestId('halve-shape').getAttribute('points')).toBe(pointsAttr(shapes[0]))
  stroke(150, 10, 150, 290)
  next()
  expect(screen.getByTestId('halve-shape').getAttribute('points')).toBe(pointsAttr(shapes[1]))
  expect(pointsAttr(shapes[1])).not.toBe(pointsAttr(shapes[0]))
})

test('자른 직후(400ms 안)의 다음 버튼 연타는 무시된다', () => {
  mount()
  stroke(150, 10, 150, 290)
  clock += 100
  fireEvent.click(screen.getByRole('button', { name: '다음 사람' }))
  expect(screen.getByTestId('turn-label').textContent).toContain(order[0].animalName)
  next()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[1].animalName)
})

test('결과 연출 도중 언마운트하면 onFinish가 불리지 않는다', () => {
  const onFinish = vi.fn()
  const { unmount } = render(<HalveGame order={order} onFinish={onFinish} rng={() => 0.5} now={now} />)
  stroke(150, 10, 150, 290)
  next()
  stroke(110, 40, 115, 260)
  next()
  advance(RECORD_END_MS - 1)
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  advance(5000)
  expect(onFinish).not.toHaveBeenCalled()
})
