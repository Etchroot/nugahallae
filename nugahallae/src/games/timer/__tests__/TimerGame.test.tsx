import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { TimerGame } from '../TimerGame'
import { RECORD_END_MS } from '../../shared/timing'
import { haptic } from '../../../platform/sdk'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))

const order = drawPieces(3, () => 0.5)
// rng=0.5 → 목표 7.5초
let clock = 0
const now = () => clock

beforeEach(() => {
  vi.useFakeTimers()
  vi.mocked(haptic).mockClear()
  clock = 0
})
afterEach(() => vi.useRealTimers())

const advance = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })
const mount = (onFinish = vi.fn(), rng = () => 0.5) => {
  render(<TimerGame order={order} onFinish={onFinish} rng={rng} now={now} />)
  return onFinish
}
/** 시작 → ms 후 멈춤 */
const play = (ms: number) => {
  clock += 500 // 탭 가드(400ms) 이후
  fireEvent.click(screen.getByRole('button', { name: '시작' }))
  clock += ms
  advance(ms)
  fireEvent.pointerDown(screen.getByRole('button', { name: '멈춤' }))
}
const next = () => {
  clock += 500 // 탭 가드(400ms) 이후
  fireEvent.click(screen.getByRole('button', { name: /^(다음 사람|결과 보기)$/ }))
}

test('규칙 띠, 목표, 차례, 시작 버튼이 보인다', () => {
  mount()
  expect(screen.getByText('목표에서 가장 멀면 벌칙')).toBeTruthy()
  expect(screen.getByText('7.5초')).toBeTruthy()
  expect(screen.getByTestId('turn-label').textContent).toContain(`${order[0].colorName} ${order[0].animalName} 차례`)
  expect(screen.getByRole('button', { name: '시작' })).toBeTruthy()
})

test('1.5초 후 숫자가 가려지고, 멈추면 실제 시간과 기록이 공개된다', () => {
  mount()
  fireEvent.click(screen.getByRole('button', { name: '시작' }))
  clock += 1000
  advance(1000)
  expect(screen.getByLabelText('경과 시간').textContent).toBe('1.00')
  clock += 1000
  advance(1000)
  expect(screen.getByLabelText('경과 시간').textContent).toBe('?.??')
  clock += 5310
  advance(5310)
  fireEvent.pointerDown(screen.getByRole('button', { name: '멈춤' }))
  expect(screen.getByLabelText('경과 시간').textContent).toBe('7.31')
  expect(screen.getByText('목표와 0.19초 차이')).toBeTruthy()
  expect(screen.queryByText(/7[.]31초/)).toBeNull()
})

test('마지막 사람 버튼은 결과 보기, 가장 먼 사람이 onFinish로 1회', () => {
  const onFinish = mount()
  play(7500) // d 0
  next()
  expect(screen.getByTestId('turn-label').textContent).toContain(`${order[1].colorName} ${order[1].animalName} 차례`)
  play(9000) // d 1.5
  next()
  play(7000) // d 0.5
  expect(screen.queryByRole('button', { name: '다음 사람' })).toBeNull()
  next() // 결과 보기
  const items = screen.getAllByRole('listitem')
  expect(items[2].textContent).toContain(pieceLabel(order[1]))
  expect(items[2].className).toContain('rg-lose')
  expect(onFinish).not.toHaveBeenCalled()
  expect(haptic).toHaveBeenCalledTimes(1)
  expect(haptic).toHaveBeenCalledWith('error')
  expect(screen.getByText(`${pieceLabel(order[1])} 목표에서 1.50초 벗어남`)).toBeTruthy()
  advance(RECORD_END_MS - 1)
  expect(onFinish).not.toHaveBeenCalled()
  advance(1)
  expect(onFinish).toHaveBeenCalledTimes(1)
  advance(5000)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[1])
})

test('가장 나쁜 기록이 동점이면 (동점자 중 랜덤) 문구', () => {
  const onFinish = mount(vi.fn(), () => 0.5)
  play(7500)
  next()
  play(9000)
  next()
  play(6000) // d 1.5 (동점)
  next()
  expect(screen.getByText(/목표에서 1\.50초 벗어남 \(동점자 중 랜덤\)$/)).toBeTruthy()
  advance(RECORD_END_MS)
  expect(onFinish).toHaveBeenCalledTimes(1)
})

test('멈춘 뒤 멈춤 입력은 중복 기록되지 않는다', () => {
  const onFinish = mount()
  play(7500)
  expect(screen.queryByRole('button', { name: '멈춤' })).toBeNull()
  next()
  play(7500)
  next()
  play(7500)
  next()
  advance(RECORD_END_MS)
  expect(onFinish).toHaveBeenCalledTimes(1)
})

test('진행 중 언마운트 → onFinish 미호출', () => {
  const onFinish = vi.fn()
  const { unmount } = render(<TimerGame order={order} onFinish={onFinish} rng={() => 0.5} now={now} />)
  fireEvent.click(screen.getByRole('button', { name: '시작' }))
  advance(500)
  unmount()
  advance(20000)
  expect(onFinish).not.toHaveBeenCalled()
  expect(haptic).not.toHaveBeenCalled()
})

test('결과 연출 도중 언마운트 → onFinish 미호출', () => {
  const onFinish = vi.fn()
  const { unmount } = render(<TimerGame order={drawPieces(2, () => 0.5)} onFinish={onFinish} rng={() => 0.5} now={now} />)
  play(7500)
  next()
  play(9000)
  next()
  advance(RECORD_END_MS - 1)
  unmount()
  advance(5000)
  expect(onFinish).not.toHaveBeenCalled()
})

test('멈춤 직후(100ms 안) 다음 사람을 눌러도 결과 화면을 건너뛰지 않는다', () => {
  mount()
  play(7500)
  clock += 100
  fireEvent.click(screen.getByRole('button', { name: '다음 사람' }))
  expect(screen.getByTestId('turn-label').textContent).toContain(`${order[0].colorName} ${order[0].animalName} 차례`)
  expect(screen.getByText('목표와 0.00초 차이')).toBeTruthy()
  clock += 400
  fireEvent.click(screen.getByRole('button', { name: '다음 사람' }))
  expect(screen.getByTestId('turn-label').textContent).toContain(`${order[1].colorName} ${order[1].animalName} 차례`)
})

test('다음 사람 직후(100ms 안) 시작을 눌러도 다음 사람의 타이머는 시작되지 않는다', () => {
  mount()
  play(7500)
  next()
  clock += 100
  fireEvent.click(screen.getByRole('button', { name: '시작' }))
  expect(screen.getByRole('button', { name: '시작' })).toBeTruthy()
  clock += 400
  fireEvent.click(screen.getByRole('button', { name: '시작' }))
  expect(screen.getByRole('button', { name: '멈춤' })).toBeTruthy()
})

test('같은 반올림 값은 동점: 목표 7.5초에서 ±0.19로 같은 두 기록', () => {
  mount(vi.fn(), () => 0.5)
  play(7310) // d 0.19
  next()
  play(7690) // d 0.19
  next()
  play(7500) // d 0
  next()
  expect(screen.getByText(/목표에서 0\.19초 벗어남 \(동점자 중 랜덤\)$/)).toBeTruthy()
})
