import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { EyetestGame } from '../EyetestGame'
import { DIRS, DIR_LABEL, LIMIT_MS, MAX_STAGE, sizeAt } from '../logic'
import type { Dir } from '../logic'
import { RECORD_END_MS } from '../../shared/timing'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))

function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

const order = drawPieces(2, () => 0.5)
let clock = 0
const now = () => clock

beforeEach(() => {
  vi.useFakeTimers()
  clock = 0
})
afterEach(() => vi.useRealTimers())

const mount = (onFinish = vi.fn()) => {
  render(<EyetestGame order={order} onFinish={onFinish} rng={seeded(3)} now={now} />)
  return onFinish
}
const start = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: '시작' }))
}
const next = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: /^(다음 사람|결과 보기)$/ }))
}
const shownDir = () => screen.getByTestId('eyetest-ring').getAttribute('data-dir') as Dir
const tap = (d: Dir) => {
  clock += 400
  fireEvent.click(screen.getByRole('button', { name: DIR_LABEL[d] }))
}
const right = () => tap(shownDir())
const wrong = () => tap(DIRS.find((d) => d !== shownDir())!)

test('방향 버튼 4개가 글자와 함께 보이고, 시작 전에는 고리가 없다', () => {
  mount()
  expect(screen.getByText('고리의 트인 쪽 맞히기 통과 단계 적으면 벌칙')).toBeTruthy()
  for (const d of DIRS) expect(screen.getByRole('button', { name: DIR_LABEL[d] })).toBeTruthy()
  expect(screen.queryByTestId('eyetest-ring')).toBeNull()
  // 버튼 자리가 실제 방향과 같다
  for (const d of DIRS) expect(screen.getByRole('button', { name: DIR_LABEL[d] }).className).toContain(`eyetest-${d}`)
})

test('맞히면 고리가 작아지고 방향이 바뀐다', () => {
  mount()
  start()
  expect(screen.getByTestId('eyetest-ring').getAttribute('width')).toBe(String(sizeAt(0)))
  const first = shownDir()
  right()
  expect(screen.getByTestId('eyetest-ring').getAttribute('width')).toBe(String(sizeAt(1)))
  expect(shownDir()).not.toBe(first)
  expect(screen.getByTestId('eyetest-note').textContent).toBe('2단계 · 통과 1')
})

test('새 고리 직후의 연타는 무시된다', () => {
  mount()
  start()
  const d = shownDir()
  clock += 400
  fireEvent.click(screen.getByRole('button', { name: DIR_LABEL[d] }))
  clock += 50
  fireEvent.click(screen.getByRole('button', { name: DIR_LABEL[d] }))
  expect(screen.getByTestId('eyetest-note').textContent).toBe('2단계 · 통과 1')
})

test('5초 안에 고르지 않으면 끝난다', () => {
  mount()
  start()
  right()
  clock += LIMIT_MS
  act(() => { vi.advanceTimersByTime(200) })
  expect(screen.getByTestId('eyetest-note').textContent).toBe('통과 1단계 · 시간 초과')
})

test('단계마다 남은 시간 막대가 줄고, 맞히면 다시 찬다', () => {
  mount()
  start()
  clock += LIMIT_MS / 2
  act(() => { vi.advanceTimersByTime(100) })
  expect(screen.getByTestId('eyetest-time').style.width).toBe('50%')
  right()
  expect(screen.getByTestId('eyetest-time').style.width).toBe('100%')
})

test('12단계를 모두 맞히면 끝난다', () => {
  mount()
  start()
  for (let i = 0; i < MAX_STAGE; i++) right()
  expect(screen.getByTestId('eyetest-note').textContent).toBe('통과 12단계 · 모두 맞힘')
})

test('틀리면 끝, 통과한 단계가 적은 사람이 onFinish로 한 번', () => {
  const onFinish = mount()
  start()
  right()
  right()
  right()
  wrong()
  expect(screen.getByTestId('eyetest-note').textContent).toMatch(/^통과 3단계 · 트인 쪽은 (위|아래|왼쪽|오른쪽)$/)
  next()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[1].animalName)
  start()
  right()
  wrong()
  next()
  const items = screen.getAllByRole('listitem')
  expect(items[1].textContent).toContain(pieceLabel(order[1]))
  expect(items[1].textContent).toContain('1단계')
  act(() => { vi.advanceTimersByTime(RECORD_END_MS + 5000) })
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[1])
})

test('진행 중 언마운트 → 타이머 정리, onFinish 없음', () => {
  const onFinish = vi.fn()
  const { unmount } = render(<EyetestGame order={order} onFinish={onFinish} now={now} />)
  start()
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  act(() => { vi.advanceTimersByTime(30000) })
  expect(onFinish).not.toHaveBeenCalled()
})
