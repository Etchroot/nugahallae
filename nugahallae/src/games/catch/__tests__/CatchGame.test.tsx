import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { CatchGame } from '../CatchGame'
import { RECORD_END_MS } from '../../shared/timing'
import { BASKET_HALF, DURATION_MS, FIELD_W, landTime, makeDrops } from '../logic'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))
vi.mock('../../../platform/sound', () => ({ playSfx: vi.fn() }))

const order = drawPieces(3, () => 0.5)
// rng=0.5 → 과일만, 모두 가운데(x=150)로 떨어진다. 가만히 있으면 전부 받는다.
// jsdom은 무대 크기가 0이라 clientX가 그대로 무대 좌표가 된다.
const drops = makeDrops(() => 0.5)
let clock = 0
const now = () => clock

beforeEach(() => {
  vi.useFakeTimers()
  clock = 0
})
afterEach(() => vi.useRealTimers())

const run = (ms: number) =>
  act(() => {
    for (let t = 0; t < ms; t += 16) {
      clock += 16
      vi.advanceTimersByTime(16)
    }
  })
const mount = (onFinish = vi.fn(), rng: () => number = () => 0.5) => {
  render(<CatchGame order={order} onFinish={onFinish} rng={rng} now={now} />)
  return onFinish
}
const start = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: '시작' }))
}
const field = () => screen.getByTestId('catch-field')
const dragTo = (x: number) => {
  fireEvent.pointerDown(field(), { clientX: 150, clientY: 250, pointerId: 1 })
  fireEvent.pointerMove(field(), { clientX: x, clientY: 250, pointerId: 1 })
  fireEvent.pointerUp(field(), { clientX: x, clientY: 250, pointerId: 1 })
}
const basketX = () => Number(screen.getByTestId('catch-basket').getAttribute('data-x'))
const score = () => screen.getByTestId('catch-score').textContent
const next = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: /^(다음 사람|결과 보기)$/ }))
}

test('규칙 띠·차례·시작 버튼이 보인다', () => {
  mount()
  expect(screen.getByText('과일은 받고 돌은 피하기 가장 낮으면 벌칙')).toBeTruthy()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[0].animalName)
  expect(screen.getByRole('button', { name: '시작' })).toBeTruthy()
  expect(screen.queryByTestId('catch-fruit')).toBeNull()
  // 남은 시간·점수는 무대 밖에 둔다(떨어지는 과일과 겹치지 않게)
  expect(screen.getByTestId('catch-field').contains(screen.getByTestId('catch-info'))).toBe(false)
})

test('바구니는 끌어서 움직이고 무대 밖으로 나가지 않는다', () => {
  mount()
  start()
  dragTo(60)
  expect(basketX()).toBe(60)
  dragTo(-50)
  expect(basketX()).toBe(BASKET_HALF)
  dragTo(900)
  expect(basketX()).toBe(FIELD_W - BASKET_HALF)
  fireEvent.keyDown(window, { key: 'ArrowLeft' })
  expect(basketX()).toBe(FIELD_W - BASKET_HALF - 24)
})

test('과일이 바구니에 닿으면 +1, 비켜 있으면 점수 없음', () => {
  mount()
  start()
  const first = landTime(drops[0])
  run(first - 100)
  expect(score()).toBe('0점')
  expect(screen.getAllByTestId('catch-fruit').length).toBeGreaterThan(0)
  run(132)
  expect(score()).toBe('1점')
  dragTo(40)
  run(landTime(drops[1]) - first + 100)
  expect(score()).toBe('1점')
})

test('돌을 받으면 -1 (음수도 된다)', () => {
  // 한 개당 rng 5번: 위치·속도·종류·그림·간격. 종류만 0.1 → 첫 과일 뒤로는 전부 돌
  const seq = [0.5, 0.5, 0.1, 0.5, 0.5]
  let k = 0
  const rng = () => seq[k++ % seq.length]
  const rocky = makeDrops(() => seq[k++ % seq.length])
  k = 0
  mount(vi.fn(), rng)
  start()
  run(landTime(rocky[2]) + 32)
  expect(screen.getAllByTestId('catch-rock').length).toBeGreaterThan(0)
  expect(score()).toBe('-1점')
})

test('15초가 지나면 끝나고 끝까지 진행하면 최저 점수로 onFinish 1회', () => {
  const onFinish = mount()
  // 1번: 가만히 → 전부 받음
  start()
  run(DURATION_MS + 32)
  expect(screen.getAllByText(`${drops.length}점`).length).toBeGreaterThan(0)
  next()
  // 2번: 처음부터 비켜 있음 → 0점
  start()
  dragTo(40)
  run(DURATION_MS + 32)
  next()
  // 3번: 5초 받다가 비킴
  start()
  run(5000)
  dragTo(40)
  run(DURATION_MS - 5000 + 32)
  expect(screen.queryByRole('button', { name: '다음 사람' })).toBeNull()
  next()
  const items = screen.getAllByRole('listitem')
  expect(items[0].textContent).toContain(pieceLabel(order[0]))
  expect(items[2].textContent).toContain(pieceLabel(order[1]))
  expect(screen.getByRole('status').textContent).toBe(`${pieceLabel(order[1])}
0점, 가장 낮음`)
  act(() => {
    vi.advanceTimersByTime(RECORD_END_MS - 1)
  })
  expect(onFinish).not.toHaveBeenCalled()
  act(() => {
    vi.advanceTimersByTime(5000)
  })
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[1])
})

test('진행 중 언마운트하면 타이머가 남지 않는다', () => {
  const onFinish = vi.fn()
  const { unmount } = render(<CatchGame order={order} onFinish={onFinish} rng={() => 0.5} now={now} />)
  start()
  run(320)
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  expect(onFinish).not.toHaveBeenCalled()
})
