import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { ChamchamGame, LOOK_MS } from '../ChamchamGame'
import { RECORD_END_MS } from '../../shared/timing'
import { haptic } from '../../../platform/sdk'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))
vi.mock('../../../platform/sound', () => ({ playSfx: vi.fn() }))

const order = drawPieces(3, () => 0.5)
let clock = 0
const now = () => clock
// 0.1이면 폰이 왼쪽, 0.9면 오른쪽
let value = 0.9
const rng = () => value

beforeEach(() => {
  vi.useFakeTimers()
  vi.mocked(haptic).mockClear()
  clock = 0
  value = 0.9
})
afterEach(() => vi.useRealTimers())

const advance = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })
const btn = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement
const pick = (name: '왼쪽' | '오른쪽') => {
  clock += 500
  fireEvent.click(btn(name))
}
/** 피하고 폰이 정면으로 돌아올 때까지 기다린다 */
const dodge = () => {
  value = 0.9
  pick('왼쪽')
  advance(LOOK_MS)
}
/** 같은 쪽을 한 번 본다(차례는 이어진다) */
const miss = () => {
  value = 0.1
  pick('왼쪽')
  advance(LOOK_MS)
}
/** 같은 쪽을 세 번 봐서 차례가 끝난다 */
const getCaught = () => {
  miss()
  miss()
  value = 0.1
  pick('왼쪽')
}
const next = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: /^(다음 사람|결과 보기)$/ }))
}
const mount = (onFinish = vi.fn()) => {
  const view = render(<ChamchamGame order={order} onFinish={onFinish} rng={rng} now={now} />)
  return { onFinish, ...view }
}
const face = () => screen.getByTestId('chamcham-face')

test('규칙 띠·차례·얼굴·방향 버튼이 보인다', () => {
  mount()
  expect(screen.getByText('폰과 같은 쪽 세 번이면 끝 적게 피하면 벌칙')).toBeTruthy()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[0].animalName)
  expect(face().getAttribute('aria-label')).toBe('폰이 정면을 봐요')
  expect(btn('왼쪽')).toBeTruthy()
  expect(btn('오른쪽')).toBeTruthy()
})

test('다른 쪽이면 피한 횟수가 늘고, 얼굴이 돌아올 때까지 버튼이 잠긴다', () => {
  mount()
  value = 0.9
  pick('왼쪽')
  expect(face().className).toContain('chamcham-right')
  expect(screen.getByText('피함 · 1번째')).toBeTruthy()
  expect(btn('왼쪽').disabled).toBe(true)
  advance(LOOK_MS)
  expect(face().className).not.toContain('chamcham-right')
  expect(btn('왼쪽').disabled).toBe(false)
  expect(screen.getByText('1번 피함. 다시 선택')).toBeTruthy()
})

test('같은 쪽을 봐도 두 번까지는 이어서 한다', () => {
  mount()
  dodge()
  value = 0.1
  pick('왼쪽')
  expect(face().className).toContain('chamcham-caught')
  expect(screen.getByText('같은 쪽 · 남은 기회 2번')).toBeTruthy()
  expect(screen.queryByRole('button', { name: '다음 사람' })).toBeNull()
  advance(LOOK_MS)
  expect(btn('왼쪽').disabled).toBe(false)
  expect(face().className).not.toContain('chamcham-caught')
  expect(screen.getByText('피함 1 · 같은 쪽 1/3')).toBeTruthy()
  miss()
  dodge()
  expect(screen.getByText('피함 2 · 같은 쪽 2/3')).toBeTruthy()
})

test('같은 쪽을 세 번 보면 끝나고 다음 사람 버튼이 나온다', () => {
  mount()
  dodge()
  dodge()
  getCaught()
  expect(face().className).toContain('chamcham-left')
  expect(screen.getByText('같은 쪽 세 번. 2번 피함')).toBeTruthy()
  expect(btn('오른쪽').disabled).toBe(true)
  next()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[1].animalName)
  expect(screen.getByText('왼쪽이나 오른쪽 선택')).toBeTruthy()
})

test('열 번을 모두 피하면 거기서 끝난다', () => {
  mount()
  for (let i = 0; i < 10; i++) dodge()
  expect(screen.getByText('10번 모두 피함')).toBeTruthy()
  expect(screen.getByRole('button', { name: '다음 사람' })).toBeTruthy()
  expect(vi.getTimerCount()).toBe(0)
})

test('피한 횟수가 가장 적은 사람이 onFinish로 한 번 불린다', () => {
  const { onFinish } = mount()
  dodge()
  dodge()
  getCaught() // 2번
  next()
  getCaught() // 0번
  next()
  dodge()
  getCaught() // 1번
  expect(screen.getByRole('button', { name: '결과 보기' })).toBeTruthy()
  next()
  const items = screen.getAllByRole('listitem')
  expect(items[2].textContent).toContain(pieceLabel(order[1]))
  expect(screen.getByText(`${pieceLabel(order[1])} 한 번도 못 피함`)).toBeTruthy()
  expect(haptic).toHaveBeenCalledTimes(1)
  advance(RECORD_END_MS - 1)
  expect(onFinish).not.toHaveBeenCalled()
  advance(1)
  advance(5000)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[1])
})

test('얼굴이 돌아오기 전에 언마운트하면 타이머가 남지 않는다', () => {
  const { onFinish, unmount } = mount()
  pick('왼쪽')
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  advance(5000)
  expect(onFinish).not.toHaveBeenCalled()
})
