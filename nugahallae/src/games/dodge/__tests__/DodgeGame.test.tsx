import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { DodgeGame } from '../DodgeGame'
import { RECORD_END_MS } from '../../shared/timing'
import { FIELD_W, MAX_MS, PLAYER_R } from '../logic'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))
vi.mock('../../../platform/sound', () => ({ playSfx: vi.fn() }))

const order = drawPieces(3, () => 0.5)
// rng=0.5 → 모든 돌이 가운데(x=150)로 떨어진다. 가만히 있으면 첫 돌(약 2.5초)에 맞는다.
// jsdom은 무대 크기가 0이라 clientX가 그대로 무대 좌표가 된다.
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
const mount = (onFinish = vi.fn(), people = order) => {
  render(<DodgeGame order={people} onFinish={onFinish} rng={() => 0.5} now={now} />)
  return onFinish
}
const start = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: '시작' }))
}
const field = () => screen.getByTestId('dodge-field')
const dragTo = (x: number) => {
  fireEvent.pointerDown(field(), { clientX: 150, clientY: 250, pointerId: 1 })
  fireEvent.pointerMove(field(), { clientX: x, clientY: 250, pointerId: 1 })
  fireEvent.pointerUp(field(), { clientX: x, clientY: 250, pointerId: 1 })
}
const meX = () => Number(screen.getByTestId('dodge-me').getAttribute('data-x'))
const next = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: /^(다음 사람|결과 보기)$/ }))
}

test('규칙 띠·차례·시작 버튼이 보이고 시작 전에는 돌이 없다', () => {
  mount()
  expect(screen.getByText('좌우로 끌어 돌 피하기 빨리 맞으면 벌칙')).toBeTruthy()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[0].animalName)
  expect(screen.queryByTestId('dodge-rock')).toBeNull()
  expect(screen.getByTestId('dodge-me').textContent).toBe(order[0].emoji)
})

test('끌면 좌우로 움직이고 무대 밖으로 나가지 않는다', () => {
  mount()
  dragTo(40) // 시작 전에는 움직이지 않는다
  expect(meX()).toBe(150)
  start()
  dragTo(40)
  expect(meX()).toBe(40)
  dragTo(-100)
  expect(meX()).toBe(PLAYER_R)
  dragTo(5000)
  expect(meX()).toBe(FIELD_W - PLAYER_R)
  fireEvent.keyDown(window, { key: 'ArrowLeft' })
  expect(meX()).toBe(FIELD_W - PLAYER_R - 24)
})

test('가만히 있으면 첫 돌에 맞아 끝난다', () => {
  mount()
  start()
  run(1500)
  expect(screen.getAllByTestId('dodge-rock').length).toBeGreaterThan(0)
  expect(screen.queryByText('돌에 맞음')).toBeNull()
  run(1500)
  expect(screen.getByText('돌에 맞음')).toBeTruthy()
  // 끝나면 위쪽 시간은 비워 같은 값이 두 번 나오지 않는다
  expect(screen.getByTestId('dodge-time').textContent).toBe('')
  expect(screen.getByRole('button', { name: '다음 사람' })).toBeTruthy()
})

test('30초를 버티면 끝까지 버틴 기록으로 끝난다', () => {
  mount()
  start()
  dragTo(30)
  run(MAX_MS + 32)
  expect(screen.getByText('끝까지 버팀')).toBeTruthy()
  expect(screen.getByText('30.00초')).toBeTruthy()
})

test('끝까지 진행하면 가장 짧게 버틴 사람으로 onFinish 1회', () => {
  const onFinish = mount()
  // 1번: 끝까지 버팀
  start()
  dragTo(30)
  run(MAX_MS + 32)
  next()
  expect(meX()).toBe(150)
  // 2번: 가만히 있다가 바로 맞음
  start()
  run(3000)
  next()
  // 3번: 10초쯤 피하다가 가운데로 돌아와서 맞음
  start()
  dragTo(30)
  run(10000)
  dragTo(150)
  run(3000)
  expect(screen.getByText('돌에 맞음')).toBeTruthy()
  expect(screen.queryByRole('button', { name: '다음 사람' })).toBeNull()
  next()
  const items = screen.getAllByRole('listitem')
  expect(items[0].textContent).toContain(pieceLabel(order[0]))
  expect(items[2].textContent).toContain(pieceLabel(order[1]))
  expect(screen.getByRole('status').textContent).toMatch(/초로 가장 짧게 버팀$/)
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

test('돌의 가로 위치는 사람마다 새로 뽑는다', () => {
  // 처음 돌 일정을 만든 뒤(가운데 0.5), 첫 사람은 왼쪽(0.1), 둘째 사람은 오른쪽(0.9)으로 뽑힌다
  let calls = 0
  let value = 0.5
  const rng = () => {
    calls += 1
    return value
  }
  render(<DodgeGame order={order} onFinish={vi.fn()} rng={rng} now={now} />)
  expect(calls).toBeGreaterThan(0)
  const rockLeft = () => parseFloat(screen.getAllByTestId('dodge-rock')[0].style.left)
  value = 0.1
  start()
  run(1500)
  const first = rockLeft()
  run(MAX_MS)
  next()
  value = 0.9
  start()
  run(1500)
  expect(rockLeft()).toBeGreaterThan(first)
})

test('진행 중 언마운트하면 타이머가 남지 않는다', () => {
  const onFinish = vi.fn()
  const { unmount } = render(<DodgeGame order={order} onFinish={onFinish} rng={() => 0.5} now={now} />)
  start()
  run(320)
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  expect(onFinish).not.toHaveBeenCalled()
})
