import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { RulerGame } from '../RulerGame'
import { CM_PX } from '../logic'
import { RECORD_END_MS } from '../../shared/timing'
import { haptic } from '../../../platform/sdk'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))

const order = drawPieces(3, () => 0.5)
// rng=0.5 → 목표 6cm (13개 후보 중 7번째)
const TARGET = 6
let clock = 0
const now = () => clock

beforeEach(() => {
  vi.useFakeTimers()
  vi.mocked(haptic).mockClear()
  clock = 0
})
afterEach(() => {
  vi.useRealTimers()
  setVisibility('visible')
})

function setVisibility(v: 'visible' | 'hidden') {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v })
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => v === 'hidden' })
}

const advance = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })
const mount = (onFinish = vi.fn(), people = order) => {
  const r = render(<RulerGame order={people} onFinish={onFinish} rng={() => 0.5} now={now} />)
  return { onFinish, ...r }
}
const area = () => screen.getByTestId('ruler-area')
/** (x0,y0)에서 눌러 (x1,y1)까지 끌고 떼기 */
const drag = (x0: number, y0: number, x1: number, y1: number, up = true) => {
  fireEvent.pointerDown(area(), { clientX: x0, clientY: y0, pointerId: 1 })
  fireEvent.pointerMove(area(), { clientX: (x0 + x1) / 2, clientY: (y0 + y1) / 2, pointerId: 1 })
  fireEvent.pointerMove(area(), { clientX: x1, clientY: y1, pointerId: 1 })
  if (up) fireEvent.pointerUp(area(), { clientX: x1, clientY: y1, pointerId: 1 })
}
const drawCm = (cm: number) => drag(20, 100, 20 + cm * CM_PX, 100)
const next = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: /^(다음 사람|결과 보기)$/ }))
}
const playAll = (cms: number[]) => {
  cms.forEach((cm) => {
    drawCm(cm)
    next()
  })
}

test('규칙 띠·차례·목표 안내가 보인다', () => {
  mount()
  expect(screen.getByText('자 없이 감으로 긋기 가장 많이 틀리면 벌칙')).toBeTruthy()
  expect(screen.getByTestId('turn-label').textContent).toBe(`${order[0].emoji}${order[0].colorName} ${order[0].animalName} 차례`)
  expect(screen.getByText(`${TARGET}cm 긋기`)).toBeTruthy()
})

test('그리는 동안 길이 숫자는 보이지 않고, 그은 뒤에는 기록 완료만 보인다', () => {
  mount()
  drag(20, 100, 20 + 4.2 * CM_PX, 100, false)
  expect(document.body.textContent).not.toMatch(/4\.2/)
  expect(document.body.textContent).not.toMatch(/±/)
  fireEvent.pointerUp(area(), { clientX: 20 + 4.2 * CM_PX, clientY: 100, pointerId: 1 })
  expect(screen.getByText('기록 완료')).toBeTruthy()
  expect(document.body.textContent).not.toMatch(/4\.2/)
  expect(document.body.textContent).not.toMatch(/±/)
})

test('세로 이동은 무시하고 가로 거리만 길이가 된다', () => {
  const { onFinish } = mount(vi.fn(), order.slice(0, 2))
  drag(20, 50, 20 + TARGET * CM_PX, 400) // 세로로 크게 움직여도 가로 6cm
  next()
  drawCm(TARGET + 1) // 오차 1.0
  next()
  expect(screen.getByText('6.0cm (0.0cm 차이)')).toBeTruthy()
  expect(screen.getByText('7.0cm (1.0cm 차이)')).toBeTruthy()
  advance(RECORD_END_MS)
  expect(onFinish).toHaveBeenCalledWith(order[1])
})

test('0.5cm 미만은 무시하고 다시 그리게 안내, 같은 사람이 다시', () => {
  mount()
  drag(20, 100, 20 + 0.3 * CM_PX, 100)
  expect(screen.getByText('더 길게 긋기')).toBeTruthy()
  expect(screen.queryByText('기록 완료')).toBeNull()
  expect(screen.queryByRole('button', { name: /다음 사람|결과 보기/ })).toBeNull()
  expect(screen.getByTestId('turn-label').textContent).toBe(`${order[0].emoji}${order[0].colorName} ${order[0].animalName} 차례`)
  drawCm(5)
  expect(screen.getByText('기록 완료')).toBeTruthy()
})

test('진행 중에는 완료한 사람 수만 한 줄로, 오차·정답은 마지막까지 비공개', () => {
  mount()
  expect(screen.getByTestId('ruler-count').textContent).toBe('0 / 3명 완료')
  drawCm(5)
  next()
  expect(screen.getByTestId('ruler-count').textContent).toBe('1 / 3명 완료')
  expect(document.body.textContent).not.toContain(`${pieceLabel(order[0])} 기록 완료`)
  expect(document.body.textContent).not.toMatch(/±/)
  expect(document.body.textContent).not.toMatch(/5\.0/)
})

test('끝까지: 순위 공개(오차·막대), 가장 틀린 말이 벌칙, onFinish 1회, haptic error 1회', () => {
  const { onFinish } = mount()
  playAll([5.5, 8, 6.2]) // 오차 0.5, 2.0, 0.2
  expect(screen.getByText('5.5cm (0.5cm 차이)')).toBeTruthy()
  expect(screen.getByText('8.0cm (2.0cm 차이)')).toBeTruthy()
  expect(screen.getByText('6.2cm (0.2cm 차이)')).toBeTruthy()
  expect(screen.getByRole('status').textContent).toBe(`${pieceLabel(order[1])}\n2.0cm 차이`)
  expect(screen.getByTestId('ruler-result')).toBeTruthy()
  expect(screen.getAllByTestId('ruler-bar')).toHaveLength(3)
  expect(screen.getByTestId('ruler-target-bar')).toBeTruthy()
  expect(vi.mocked(haptic).mock.calls.filter((c) => c[0] === 'error')).toHaveLength(1)
  expect(onFinish).not.toHaveBeenCalled()
  advance(RECORD_END_MS - 1)
  expect(onFinish).not.toHaveBeenCalled()
  advance(1)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[1])
  advance(5000)
  expect(onFinish).toHaveBeenCalledTimes(1)
})

test('다음 사람 연타는 한 번만 넘어간다', () => {
  mount()
  drawCm(5)
  clock += 500
  const btn = screen.getByRole('button', { name: /다음 사람/ })
  fireEvent.click(btn)
  clock += 10
  fireEvent.click(btn)
  expect(screen.getByTestId('turn-label').textContent).toBe(`${order[1].emoji}${order[1].colorName} ${order[1].animalName} 차례`)
})

test('백그라운드로 가면 그리던 시도는 무효, 다시 하기', () => {
  mount()
  drag(20, 100, 20 + 5 * CM_PX, 100, false)
  act(() => {
    setVisibility('hidden')
    document.dispatchEvent(new Event('visibilitychange'))
  })
  setVisibility('visible')
  fireEvent.pointerUp(area(), { clientX: 20 + 5 * CM_PX, clientY: 100, pointerId: 1 })
  expect(screen.getByText('다시 하기')).toBeTruthy()
  expect(screen.queryByText('기록 완료')).toBeNull()
  expect(screen.getByTestId('turn-label').textContent).toBe(`${order[0].emoji}${order[0].colorName} ${order[0].animalName} 차례`)
  drawCm(5)
  expect(screen.getByText('기록 완료')).toBeTruthy()
})

test('결과 연출 중 언마운트하면 onFinish가 호출되지 않는다', () => {
  const { onFinish, unmount } = mount()
  playAll([5, 6, 7])
  unmount()
  advance(RECORD_END_MS * 2)
  expect(onFinish).not.toHaveBeenCalled()
})

test('동점이면 rng로 고르고 문구에 (동점자 중 랜덤)', () => {
  mount()
  playAll([5, 7, 6]) // 오차 1, 1, 0
  expect(screen.getByRole('status').textContent).toMatch(/\n1\.0cm 차이 \(동점자 중 랜덤\)$/)
})

const SHAPES = 'line,circle,path,rect,polyline'

test('손을 떼면 그은 선과 끝점이 화면에서 사라지고, 다음 사람에게 앞사람 흔적이 없다', () => {
  mount()
  drag(20, 100, 20 + 4.2 * CM_PX, 100, false)
  expect(area().querySelectorAll('line').length).toBeGreaterThan(0)
  fireEvent.pointerUp(area(), { clientX: 20 + 4.2 * CM_PX, clientY: 100, pointerId: 1 })
  expect(screen.getByText('기록 완료')).toBeTruthy()
  expect(area().querySelectorAll(SHAPES)).toHaveLength(0)
  advance(1000)
  expect(area().querySelectorAll(SHAPES)).toHaveLength(0)
  next()
  expect(area().querySelectorAll(SHAPES)).toHaveLength(0)
  expect(screen.queryByText('기록 완료')).toBeNull()
})

test('끝나기 전까지 innerHTML 어디에도 길이·오차·±가 새지 않는다', () => {
  mount()
  drawCm(4.2)
  next()
  drag(20, 100, 20 + 5 * CM_PX, 100, false)
  fireEvent.pointerUp(area(), { clientX: 20 + 5 * CM_PX, clientY: 100, pointerId: 1 })
  const html = document.body.innerHTML
  expect(html).not.toMatch(/±/)
  expect(html).not.toMatch(/4\.2|5\.0|189|158\.76|226\.8/)
  expect(area().innerHTML).toBe('')
})

test('pointercancel은 기록하지 않고 다시 하기', () => {
  mount()
  drag(20, 100, 20 + 5 * CM_PX, 100, false)
  fireEvent.pointerCancel(area(), { clientX: 0, clientY: 0, pointerId: 1 })
  expect(screen.getByText('다시 하기')).toBeTruthy()
  expect(screen.queryByText('기록 완료')).toBeNull()
  expect(area().querySelectorAll(SHAPES)).toHaveLength(0)
  expect(screen.queryByRole('button', { name: /다음 사람|결과 보기/ })).toBeNull()
  drawCm(5)
  expect(screen.getByText('기록 완료')).toBeTruthy()
})

test('lostpointercapture도 시도를 무효로 한다', () => {
  mount()
  drag(20, 100, 20 + 5 * CM_PX, 100, false)
  fireEvent.lostPointerCapture(area(), { pointerId: 1 })
  expect(screen.getByText('다시 하기')).toBeTruthy()
  expect(screen.queryByText('기록 완료')).toBeNull()
})

test('정상 종료 뒤 늦게 오는 lostpointercapture는 기록을 지우지 않는다', () => {
  mount()
  drawCm(5)
  fireEvent.lostPointerCapture(area(), { pointerId: 1 })
  expect(screen.getByText('기록 완료')).toBeTruthy()
})

test('그리는 폭은 SVG 실제 폭(clientWidth)을 따르고, 목표도 그 폭에 맞춘다', () => {
  const spy = vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(300)
  try {
    render(<RulerGame order={order} onFinish={vi.fn()} rng={() => 0.999999} now={now} />)
    expect(area().getAttribute('viewBox')).toBe('0 0 300 240')
    expect(screen.getByText('7cm 긋기')).toBeTruthy()
  } finally {
    spy.mockRestore()
  }
})

test('두 번째 손가락은 선을 움직이거나 끝낼 수 없다', () => {
  mount()
  fireEvent.pointerDown(area(), { clientX: 20, clientY: 100, pointerId: 1 })
  fireEvent.pointerDown(area(), { clientX: 200, clientY: 150, pointerId: 2 })
  fireEvent.pointerMove(area(), { clientX: 20 + 5 * CM_PX, clientY: 100, pointerId: 1 })
  fireEvent.pointerMove(area(), { clientX: 300, clientY: 100, pointerId: 2 })
  fireEvent.pointerUp(area(), { clientX: 300, clientY: 100, pointerId: 2 })
  expect(screen.queryByText('기록 완료')).toBeNull()
  fireEvent.pointerUp(area(), { clientX: 20 + 5 * CM_PX, clientY: 100, pointerId: 1 })
  expect(screen.getByText('기록 완료')).toBeTruthy()
})

test('10명이어도 완료 표시는 한 줄이고 끝까지 진행된다', () => {
  const ten = drawPieces(10, () => 0.5)
  const { onFinish } = mount(vi.fn(), ten)
  ten.forEach((_, i) => {
    expect(screen.getByTestId('ruler-count').textContent).toBe(`${i} / 10명 완료`)
    expect(document.querySelectorAll('.rul-stage li')).toHaveLength(0)
    drawCm(3 + i * 0.5)
    next()
  })
  advance(RECORD_END_MS)
  expect(onFinish).toHaveBeenCalledTimes(1)
})

test('화면 기준 1cm 막대가 보인다', () => {
  mount()
  const ref = screen.getByTestId('ruler-ref')
  expect(ref.textContent).toBe('1cm')
  expect((ref.firstElementChild as HTMLElement).style.width).toBe(`${CM_PX}px`)
})
