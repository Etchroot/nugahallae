import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { CircleGame } from '../CircleGame'
import { analyze } from '../logic'
import type { Pt } from '../logic'
import { RECORD_END_MS } from '../../shared/timing'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))

const order = drawPieces(2, () => 0.5)
let clock = 0
const now = () => clock

beforeEach(() => {
  vi.useFakeTimers()
  clock = 0
})
afterEach(() => vi.useRealTimers())

const advance = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })
const mount = (onFinish = vi.fn()) => {
  render(<CircleGame order={order} onFinish={onFinish} rng={() => 0.5} now={now} />)
  return onFinish
}
const pad = () => screen.getByTestId('circle-pad')
const arc = (rx: number, ry: number, toDeg = 360, n = 48): Pt[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = (((toDeg * i) / n) * Math.PI) / 180
    return { x: 160 + rx * Math.cos(a), y: 150 + ry * Math.sin(a) }
  })
/** 테스트 환경에서는 화면 좌표가 그대로 그림판 좌표 */
const draw = (pts: Pt[]) => {
  const at = (p: Pt) => ({ pointerId: 1, clientX: p.x, clientY: p.y })
  fireEvent.pointerDown(pad(), at(pts[0]))
  for (const p of pts.slice(1, -1)) fireEvent.pointerMove(pad(), at(p))
  fireEvent.pointerUp(pad(), at(pts[pts.length - 1]))
}
const scoreOfPts = (pts: Pt[]) => {
  const r = analyze(pts)
  if (!r.ok) throw new Error(r.reason)
  return r.score
}
const next = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: /^(다음 사람|결과 보기)$/ }))
}
const score = () => screen.getByTestId('circle-score').textContent
const note = () => screen.getByTestId('circle-note').textContent

test('규칙 띠·차례·안내가 보이고 그림판은 비어 있다', () => {
  mount()
  expect(screen.getByText('가장 덜 둥글면 벌칙')).toBeTruthy()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[0].animalName)
  expect(note()).toBe('한 번에 동그라미 그리기')
  expect(screen.queryByTestId('circle-ink')).toBeNull()
  expect(screen.queryByRole('button')).toBeNull()
})

test('그리는 동안 선이 보이고, 떼면 점수가 나온다', () => {
  mount()
  const pts = arc(80, 80)
  fireEvent.pointerDown(pad(), { pointerId: 1, clientX: pts[0].x, clientY: pts[0].y })
  fireEvent.pointerMove(pad(), { pointerId: 1, clientX: pts[1].x, clientY: pts[1].y })
  expect(screen.getByTestId('circle-ink').getAttribute('d')).toMatch(/^M240\.0 150\.0L/)
  expect(screen.getByTestId('circle-ink').getAttribute('stroke')).toBe(order[0].color)
  for (const p of pts.slice(2, -1)) fireEvent.pointerMove(pad(), { pointerId: 1, clientX: p.x, clientY: p.y })
  fireEvent.pointerUp(pad(), { pointerId: 1, clientX: pts[48].x, clientY: pts[48].y })
  expect(score()).toBe('100.0점')
  expect(Number(screen.getByTestId('circle-ideal').getAttribute('r'))).toBeCloseTo(80, 0)
  // 점수가 나온 뒤에는 다시 그릴 수 없다
  draw(arc(100, 50))
  expect(score()).toBe('100.0점')
})

test('둥근 정도로 점수가 매겨지고, 가장 낮은 사람이 벌칙', () => {
  const onFinish = mount()
  const good = arc(82, 78)
  const bad = arc(105, 55)
  draw(good)
  expect(score()).toBe(`${scoreOfPts(good).toFixed(1)}점`)
  next()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[1].animalName)
  expect(score()).toBe('')
  expect(screen.queryByTestId('circle-ink')).toBeNull()
  draw(bad)
  expect(scoreOfPts(bad)).toBeLessThan(scoreOfPts(good))
  expect(score()).toBe(`${scoreOfPts(bad).toFixed(1)}점`)
  expect(screen.queryByRole('button', { name: '다음 사람' })).toBeNull()
  next()
  const items = screen.getAllByRole('listitem')
  expect(items[1].textContent).toContain(pieceLabel(order[1]))
  expect(items[1].className).toContain('rg-lose')
  expect(screen.getByRole('status').textContent).toContain(`${scoreOfPts(bad).toFixed(1)}점으로 가장 낮음`)
  advance(RECORD_END_MS - 1)
  expect(onFinish).not.toHaveBeenCalled()
  advance(5000)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[1])
})

test('작거나 거의 돌지 않았으면 다시 그린다. 두 번까지', () => {
  mount()
  draw(arc(20, 20))
  expect(note()).toBe('더 크게 그리기 (남은 기회 2번)')
  expect(score()).toBe('')
  draw(arc(200, 200, 120))
  expect(note()).toBe('한 바퀴 다 돌리기 (남은 기회 1번)')
  expect(screen.queryByRole('button')).toBeNull()
  // 세 번째에는 제대로 그리면 점수가 나온다
  draw(arc(80, 80))
  expect(score()).toBe('100.0점')
  expect(note()).toBe('')
})

test('세 번 다 안 되면 0점', () => {
  mount()
  draw(arc(200, 200, 120))
  expect(note()).toBe('한 바퀴 다 돌리기 (남은 기회 2번)')
  draw(arc(200, 200, 120))
  draw(arc(200, 200, 120))
  expect(score()).toBe('0.0점')
  expect(note()).toBe('동그라미 실패')
  expect(screen.getByRole('button', { name: '다음 사람' })).toBeTruthy()
  // 다음 사람은 다시 기회를 처음부터 받는다
  next()
  draw(arc(20, 20))
  expect(note()).toBe('더 크게 그리기 (남은 기회 2번)')
})

test('반 바퀴 넘게 그리고 끝을 잇지 않으면 다시 그리지 못하고 감점으로 확정', () => {
  mount()
  const open = arc(80, 80, 320)
  draw(open)
  expect(note()).toBe('끝을 잇지 않아 감점')
  expect(score()).toBe(`${scoreOfPts(open).toFixed(1)}점`)
  expect(scoreOfPts(open)).toBeLessThan(80)
  expect(screen.getByRole('button', { name: '다음 사람' })).toBeTruthy()
  // 확정된 뒤에는 다시 그려도 점수가 바뀌지 않는다
  draw(arc(80, 80))
  expect(score()).toBe(`${scoreOfPts(open).toFixed(1)}점`)
})

test('끊긴 획은 세지 않는다', () => {
  mount()
  fireEvent.pointerDown(pad(), { pointerId: 1, clientX: 100, clientY: 100 })
  fireEvent.pointerMove(pad(), { pointerId: 1, clientX: 150, clientY: 120 })
  fireEvent.pointerCancel(pad(), { pointerId: 1 })
  expect(note()).toBe('한 번에 동그라미 그리기')
  expect(screen.queryByTestId('circle-ink')).toBeNull()
  draw(arc(20, 20))
  expect(note()).toBe('더 크게 그리기 (남은 기회 2번)')
})

test('결과 연출 도중 언마운트하면 onFinish가 불리지 않는다', () => {
  const onFinish = vi.fn()
  const { unmount } = render(<CircleGame order={order} onFinish={onFinish} rng={() => 0.5} now={now} />)
  draw(arc(80, 80))
  next()
  draw(arc(100, 60))
  next()
  advance(RECORD_END_MS - 1)
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  advance(5000)
  expect(onFinish).not.toHaveBeenCalled()
})
