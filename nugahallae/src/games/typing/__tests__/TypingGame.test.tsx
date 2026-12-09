import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { TypingGame } from '../TypingGame'
import { LIMIT_MS, pickSentences } from '../logic'
import { RECORD_END_MS } from '../../shared/timing'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))

const order = drawPieces(2, () => 0.5)
// 사람마다 다른 문장(rng 0.5로 섞은 앞 두 개)
const [TARGET, SECOND] = pickSentences(() => 0.5, 2)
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
const mount = (onFinish = vi.fn()) => {
  const view = render(<TypingGame order={order} onFinish={onFinish} rng={() => 0.5} now={now} />)
  return { onFinish, ...view }
}
const input = () => screen.getByTestId('typing-input') as HTMLInputElement
const status = () => screen.getByTestId('typing-status').textContent
const type = (v: string) => fireEvent.change(input(), { target: { value: v } })
const start = () => {
  advance(500)
  fireEvent.click(screen.getByRole('button', { name: '시작' }))
}
const next = () => {
  advance(500)
  fireEvent.click(screen.getByRole('button', { name: /^(다음 사람|결과 보기)$/ }))
}

test('시작 전에는 문장과 입력창이 없고, 시작하면 입력창에 초점이 간다', () => {
  mount()
  expect(screen.getByText('똑같이 따라 쓰기 가장 느리면 벌칙')).toBeTruthy()
  expect(screen.queryByTestId('typing-input')).toBeNull()
  start()
  expect(screen.getByTestId('typing-target').textContent).toBe(TARGET)
  expect(document.activeElement).toBe(input())
  expect(input().value).toBe('')
  expect(status()).toBe('첫 글자부터 40초 안에')
})

test('시간은 시작 버튼이 아니라 첫 글자부터 잰다', () => {
  mount()
  start()
  advance(5000)
  expect(vi.getTimerCount()).toBe(0)
  type(TARGET.slice(0, 1))
  advance(3000)
  expect(status()).toBe('3.0초')
  type(TARGET)
  expect(status()).toBe('3.00초')
})

test('맞게 친 글자까지만 색이 바뀐다', () => {
  const { container } = mount()
  start()
  type(TARGET.slice(0, 4))
  expect(container.querySelectorAll('.typing-ok')).toHaveLength(4)
  type(TARGET.slice(0, 2) + '가')
  expect(container.querySelectorAll('.typing-ok')).toHaveLength(2)
})

test('한글 조합 중간 값이나 끝에 붙은 공백으로는 끝나지 않는다', () => {
  mount()
  start()
  type(TARGET.slice(0, -1) + 'ㅇ')
  expect(screen.queryByRole('button', { name: '다음 사람' })).toBeNull()
  type(TARGET + ' ')
  expect(screen.queryByRole('button', { name: '다음 사람' })).toBeNull()
  expect(input().className).toContain('typing-off')
  type(TARGET)
  expect(screen.getByRole('button', { name: '다음 사람' })).toBeTruthy()
  expect(input().readOnly).toBe(true)
})

test('사람이 바뀌면 입력창이 비고, 느린 사람이 벌칙으로 한 번 불린다', () => {
  const { onFinish } = mount()
  start()
  type('ㅂ')
  advance(4000)
  type(TARGET)
  expect(status()).toBe('4.00초')
  next()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[1].animalName)
  expect(screen.queryByTestId('typing-input')).toBeNull()
  start()
  expect(input().value).toBe('')
  // 다음 사람은 글자 수가 같은 다른 문장
  expect(screen.getByTestId('typing-target').textContent).toBe(SECOND)
  expect(SECOND).not.toBe(TARGET)
  expect(SECOND.length).toBe(TARGET.length)
  type('ㅂ')
  advance(7500)
  type(SECOND)
  expect(status()).toBe('7.50초')
  next()
  const items = screen.getAllByRole('listitem')
  expect(items[1].textContent).toContain(pieceLabel(order[1]))
  advance(RECORD_END_MS)
  advance(5000)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[1])
})

test('중간에 틀리면 끝까지 치기 전에 바로 빨간 테두리', () => {
  mount()
  start()
  type(TARGET.slice(0, 3))
  expect(input().className).not.toContain('typing-off')
  type(TARGET.slice(0, 2) + '갉' + TARGET.slice(3, 5))
  expect(input().className).toContain('typing-off')
  type(TARGET.slice(0, 5))
  expect(input().className).not.toContain('typing-off')
})

test('40초가 지나면 남은 글자 수로 끝난다', () => {
  mount()
  start()
  type(TARGET.slice(0, 3))
  advance(LIMIT_MS)
  expect(status()).toBe(`40초 (${TARGET.length - 3}자 남음)`)
  expect(screen.getByRole('button', { name: '다음 사람' })).toBeTruthy()
})

test('진행 중 언마운트하면 타이머가 남지 않고 onFinish도 없다', () => {
  const { onFinish, unmount } = mount()
  start()
  type('ㅂ')
  unmount()
  // 되풀이 타이머가 남아 있으면 시간이 지나도 개수가 0이 되지 않는다
  advance(LIMIT_MS * 2)
  expect(vi.getTimerCount()).toBe(0)
  expect(onFinish).not.toHaveBeenCalled()
})
