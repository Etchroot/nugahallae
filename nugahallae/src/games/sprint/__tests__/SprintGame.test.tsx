import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { SprintGame } from '../SprintGame'
import { RECORD_END_MS } from '../../shared/timing'
import { MAX_MS, STEPS } from '../logic'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))
vi.mock('../../../platform/sound', () => ({ playSfx: vi.fn() }))

const order = drawPieces(3, () => 0.5)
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
  render(<SprintGame order={people} onFinish={onFinish} rng={() => 0.5} now={now} />)
  return onFinish
}
const start = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: '시작' }))
}
const left = () => fireEvent.pointerDown(screen.getByRole('button', { name: '왼발' }))
const right = () => fireEvent.pointerDown(screen.getByRole('button', { name: '오른발' }))
const metersText = () => screen.getByTestId('sprint-meters').textContent
/** 50걸음을 걸음당 stepMs 간격으로 달린다 → 기록은 49 × stepMs */
const playRound = (stepMs: number) => {
  start()
  for (let i = 0; i < STEPS; i++) {
    if (i > 0) advance(stepMs)
    if (i % 2 === 0) left()
    else right()
  }
}
const next = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: /^(다음 사람|결과 보기)$/ }))
}

test('규칙 띠·차례·시작 버튼이 보이고 시작 전에는 발 버튼이 잠겨 있다', () => {
  mount()
  expect(screen.getByText('두 발 번갈아 누르기 가장 늦으면 벌칙')).toBeTruthy()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[0].animalName)
  expect((screen.getByRole('button', { name: '왼발' }) as HTMLButtonElement).disabled).toBe(true)
  left()
  expect(metersText()).toBe('0m')
})

test('번갈아 누르면 2m씩, 같은 발 연속은 무효, 동물이 진행률만큼 이동', () => {
  mount()
  start()
  left()
  expect(metersText()).toBe('2m')
  left()
  left()
  expect(metersText()).toBe('2m')
  right()
  expect(metersText()).toBe('4m')
  right()
  expect(metersText()).toBe('4m')
  left()
  expect(metersText()).toBe('6m')
  expect(screen.getByTestId('sprint-me').style.left).toBe('6%')
})

test('시간은 시작 버튼이 아니라 첫 누름부터 잰다', () => {
  mount()
  start()
  advance(3000) // 출발 전 대기: 기록에 들어가지 않는다
  expect(screen.getByText('아무 발이나 누르면 출발')).toBeTruthy()
  for (let i = 0; i < STEPS; i++) {
    if (i > 0) advance(100)
    if (i % 2 === 0) left()
    else right()
  }
  expect(metersText()).toBe('4.90초')
  expect(screen.getByText('도착')).toBeTruthy()
  expect((screen.getByRole('button', { name: '왼발' }) as HTMLButtonElement).disabled).toBe(true)
})

test('30초 안에 못 들어오면 시간 초과로 끝난다', () => {
  mount()
  start()
  left()
  right()
  advance(MAX_MS + 16)
  expect(metersText()).toBe('4m')
  expect(screen.getByText('시간 종료')).toBeTruthy()
  expect(screen.getByRole('button', { name: '다음 사람' })).toBeTruthy()
})

test('끝까지 진행하면 가장 느린 사람으로 onFinish 1회', () => {
  const onFinish = mount()
  playRound(100) // 4.90초
  next()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[1].animalName)
  expect(metersText()).toBe('0m')
  playRound(200) // 9.80초
  next()
  playRound(150) // 7.35초
  expect(screen.queryByRole('button', { name: '다음 사람' })).toBeNull()
  next()
  // 순위 화면의 규칙 띠도 진행 중 화면과 같은 두 줄
  expect(document.querySelector('.rg-bar')?.textContent).toBe('두 발 번갈아 누르기\n가장 늦으면 벌칙')
  const items = screen.getAllByRole('listitem')
  expect(items[0].textContent).toContain('4.90초')
  expect(items[2].textContent).toContain(pieceLabel(order[1]))
  expect(screen.getByRole('status').textContent).toBe(`${pieceLabel(order[1])}\n9.80초로 가장 늦게 도착`)
  act(() => {
    vi.advanceTimersByTime(RECORD_END_MS - 1)
  })
  expect(onFinish).not.toHaveBeenCalled()
  act(() => {
    vi.advanceTimersByTime(40000)
  })
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[1])
})

test('진행 중 언마운트하면 타이머가 남지 않는다', () => {
  const onFinish = vi.fn()
  const { unmount } = render(<SprintGame order={order} onFinish={onFinish} rng={() => 0.5} now={now} />)
  start()
  left()
  advance(300)
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  expect(onFinish).not.toHaveBeenCalled()
})
