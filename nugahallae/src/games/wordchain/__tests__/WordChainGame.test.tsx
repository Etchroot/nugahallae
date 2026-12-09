import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { WordChainGame } from '../WordChainGame'
import { LIMIT_MS, STARTS } from '../logic'
import { END_EFFECT_MS } from '../../shared/timing'
import { haptic } from '../../../platform/sdk'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))

const order = drawPieces(3, () => 0.5)
let clock = 0
const now = () => clock
const advance = (ms: number) =>
  act(() => {
    clock += ms
    vi.advanceTimersByTime(ms)
  })

beforeEach(() => {
  vi.useFakeTimers()
  vi.mocked(haptic).mockClear()
  clock = 10000
})
afterEach(() => vi.useRealTimers())

// rng 0 → 시작 낱말 '사과'
const mount = (onFinish = vi.fn()) => {
  const r = render(<WordChainGame order={order} onFinish={onFinish} rng={() => 0} now={now} />)
  return { onFinish, ...r }
}
const start = () => fireEvent.click(screen.getByRole('button', { name: '시작' }))
const type = (w: string) => {
  fireEvent.change(screen.getByLabelText('낱말 입력'), { target: { value: w } })
  fireEvent.click(screen.getByRole('button', { name: '확인' }))
}
const turnText = () => screen.getByTestId('turn-label').textContent

test('시작 낱말과 규칙 띠가 보이고, 시작 전에는 입력창이 없다', () => {
  mount()
  expect(STARTS[0]).toBe('사과')
  expect(screen.getByText('끝 글자로 시작하는 낱말 잇기')).toBeTruthy()
  expect(screen.getByTestId('wordchain-word').textContent).toBe('사과')
  expect(screen.queryByLabelText('낱말 입력')).toBeNull()
  start()
  expect(screen.getByLabelText('낱말 입력')).toBeTruthy()
  expect(screen.queryByRole('button', { name: '앞 낱말은 없는 말' })).toBeNull()
})

test('맞는 낱말을 적으면 다음 사람으로 넘어가고 시간이 다시 찬다', () => {
  mount()
  start()
  advance(5000)
  type('과자')
  expect(screen.getByTestId('wordchain-word').textContent).toBe('과자')
  expect(turnText()).toContain(order[1].animalName)
  expect((screen.getByLabelText('낱말 입력') as HTMLInputElement).value).toBe('')
  expect(screen.getByTestId('wordchain-fill').style.width).toBe('100%')
  advance(LIMIT_MS - 50)
  expect(screen.queryByRole('status')).toBeNull()
})

test('조건에 안 맞으면 이유를 보여 주고 차례와 시간은 그대로', () => {
  const { onFinish } = mount()
  start()
  advance(6000)
  type('나무')
  expect(screen.getByRole('alert').textContent).toBe("'과' 글자로 시작하는 낱말만 가능")
  expect(turnText()).toContain(order[0].animalName)
  type('과')
  expect(screen.getByRole('alert').textContent).toBe('한글 2~6글자로 입력')
  advance(5950)
  expect(screen.queryByRole('status')).toBeNull()
  advance(50)
  expect(screen.getByRole('status').textContent).toBe(`${pieceLabel(order[0])}
시간 초과`)
  advance(END_EFFECT_MS)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[0])
})

test('이미 나온 말은 받지 않는다', () => {
  mount()
  start()
  type('과자')
  type('자두')
  type('두부')
  type('부사')
  type('사과')
  expect(screen.getByRole('alert').textContent).toBe('이미 나온 말')
  expect(screen.getByTestId('wordchain-word').textContent).toBe('부사')
})

test('없는 말를 누르면 방금 적은 사람이 벌칙', () => {
  const { onFinish } = mount()
  start()
  advance(500)
  type('과자')
  advance(500)
  type('자갈밭')
  expect(turnText()).toContain(order[2].animalName)
  expect(screen.getByText('없는 말이면 함께 판단해 아래 버튼')).toBeTruthy()
  advance(500)
  fireEvent.click(screen.getByRole('button', { name: '앞 낱말은 없는 말' }))
  expect(screen.getByRole('status').textContent).toBe(`${pieceLabel(order[1])}
없는 말 입력`)
  expect(haptic).toHaveBeenCalledTimes(1)
  advance(END_EFFECT_MS - 1)
  expect(onFinish).not.toHaveBeenCalled()
  advance(1)
  advance(30000)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[1])
})

test('12초를 넘기면 지금 차례인 사람이 벌칙', () => {
  const { onFinish } = mount()
  start()
  advance(500)
  type('과자')
  advance(LIMIT_MS - 1)
  expect(screen.queryByRole('status')).toBeNull()
  advance(1)
  expect(screen.getByRole('status').textContent).toBe(`${pieceLabel(order[1])}
시간 초과`)
  type('자두')
  expect(screen.getByTestId('wordchain-word').textContent).toBe('과자')
  advance(END_EFFECT_MS)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[1])
})

test('입력창 글자는 16px 이상이고 선택 금지를 푼다', () => {
  const css = readFileSync(join(__dirname, '..', 'wordchain.css'), 'utf8')
  const block = /\.wordchain-input\s*\{([^}]*)\}/.exec(css)?.[1] ?? ''
  const size = Number(/font-size:\s*(\d+)px/.exec(block)?.[1])
  expect(size).toBeGreaterThanOrEqual(16)
  expect(block).toMatch(/user-select:\s*text/)
})

test('진행 중 언마운트하면 타이머가 정리된다', () => {
  const { onFinish, unmount } = mount()
  start()
  advance(1000)
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  advance(30000)
  expect(onFinish).not.toHaveBeenCalled()
})
