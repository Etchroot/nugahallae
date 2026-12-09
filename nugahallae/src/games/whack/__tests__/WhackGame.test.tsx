import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { WhackGame } from '../WhackGame'
import { RECORD_END_MS } from '../../shared/timing'
import { DURATION_MS, makeSchedule } from '../logic'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))
vi.mock('../../../platform/sound', () => ({ playSfx: vi.fn() }))

const order = drawPieces(3, () => 0.5)
// rng=0.5 → 두더지는 늘 4번 구멍에 한 마리씩, 500ms부터 860ms 간격
const schedule = makeSchedule(() => 0.5)
let clock = 0
const now = () => clock

beforeEach(() => {
  vi.useFakeTimers()
  clock = 0
})
afterEach(() => vi.useRealTimers())

const advance = (ms: number) =>
  act(() => {
    clock += ms
    vi.advanceTimersByTime(ms)
  })
const mount = (onFinish = vi.fn(), people = order) => {
  render(<WhackGame order={people} onFinish={onFinish} rng={() => 0.5} now={now} />)
  return onFinish
}
const start = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: '시작' }))
}
const tap = (hole: number) => fireEvent.pointerDown(screen.getByTestId(`whack-hole-${hole}`))
/** 앞에서부터 n마리를 잡고 끝까지 기다린다 */
const playRound = (n: number) => {
  start()
  let t = 0
  for (let i = 0; i < n; i++) {
    const target = schedule[i].at + 100
    advance(target - t)
    t = target
    tap(schedule[i].hole)
  }
  advance(DURATION_MS - t)
}
const next = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: /^(다음 사람|결과 보기)$/ }))
}

test('규칙 띠·차례·시작 버튼과 구멍 9개가 보인다', () => {
  mount()
  expect(screen.getByText('빈 구멍 누르면 1마리 감점 가장 적게 잡으면 벌칙')).toBeTruthy()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[0].animalName)
  expect(screen.getByRole('button', { name: '시작' })).toBeTruthy()
  expect(screen.getAllByRole('button', { name: /^구멍/ })).toHaveLength(9)
})

test('두더지는 0.7초만 나와 있고, 누르면 +1', () => {
  mount()
  start()
  advance(400)
  expect(screen.queryByTestId('whack-mole')).toBeNull()
  advance(200) // 600ms
  expect(screen.getAllByTestId('whack-mole')).toHaveLength(1)
  tap(4)
  expect(screen.getByTestId('whack-count').textContent).toBe('1')
  expect(screen.queryByTestId('whack-mole')).toBeNull()
  tap(4) // 이미 잡은 두더지 자리는 빈 구멍
  expect(screen.getByTestId('whack-count').textContent).toBe('0')
  advance(700) // 1300ms: 다음 두더지(1360ms) 전
  expect(screen.queryByTestId('whack-mole')).toBeNull()
})

test('빈 구멍을 누르면 1마리 감점(0 아래로는 안 내려감)', () => {
  mount()
  start()
  advance(600)
  tap(0)
  expect(screen.getByTestId('whack-count').textContent).toBe('0')
  expect(screen.getByTestId('whack-hole-0').className).toContain('whack-miss')
  expect(screen.getAllByTestId('whack-mole')).toHaveLength(1)
  tap(4)
  expect(screen.getByTestId('whack-count').textContent).toBe('1')
  tap(8)
  expect(screen.getByTestId('whack-count').textContent).toBe('0')
})

test('구멍 9개를 마구 두드리면 다 잡지 못한다', () => {
  mount()
  start()
  for (let t = 0; t < DURATION_MS; t += 250) {
    advance(250)
    for (let h = 0; h < 9; h++) tap(h)
  }
  expect(Number(screen.getByTestId('whack-count').textContent)).toBeLessThanOrEqual(1)
})

test('10초가 지나면 끝나고 그 뒤 입력은 무시된다', () => {
  mount()
  playRound(2)
  expect(screen.getByText('끝')).toBeTruthy()
  tap(4)
  expect(screen.getByTestId('whack-count').textContent).toBe('2')
  expect(screen.getByRole('button', { name: '다음 사람' })).toBeTruthy()
})

test('끝까지 진행하면 가장 적게 잡은 사람으로 onFinish 1회', () => {
  const onFinish = mount()
  playRound(3)
  next()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[1].animalName)
  playRound(1)
  next()
  playRound(2)
  expect(screen.queryByRole('button', { name: '다음 사람' })).toBeNull()
  next()
  const items = screen.getAllByRole('listitem')
  expect(items[2].textContent).toContain(pieceLabel(order[1]))
  expect(items[2].textContent).toContain('1마리')
  expect(screen.getByRole('status').textContent).toBe(`${pieceLabel(order[1])}
1마리로 가장 적음`)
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
  const { unmount } = render(<WhackGame order={order} onFinish={onFinish} rng={() => 0.5} now={now} />)
  start()
  advance(300)
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  expect(onFinish).not.toHaveBeenCalled()
})
