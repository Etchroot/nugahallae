import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { DrawGame } from '../DrawGame'
import { MAX_MS, pickWords } from '../logic'
import { RECORD_END_MS } from '../../shared/timing'
import { haptic } from '../../../platform/sdk'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))

const order = drawPieces(3, () => 0.5)
const words = pickWords(3, () => 0.5)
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

const mount = (onFinish = vi.fn()) => {
  const r = render(<DrawGame order={order} onFinish={onFinish} rng={() => 0.5} now={now} />)
  return { onFinish, ...r }
}
const peekBtn = () => screen.getByRole('button', { name: '제시어 보기' })
const peek = () => {
  fireEvent.pointerDown(peekBtn())
  fireEvent.pointerUp(peekBtn())
}
const start = () => {
  peek()
  advance(500)
  fireEvent.click(screen.getByRole('button', { name: '시작' }))
}
const pen = (type: string, pointerId: number, x: number, y: number) => {
  const e = new Event(type, { bubbles: true, cancelable: true })
  Object.assign(e, { pointerId, pointerType: 'touch', clientX: x, clientY: y })
  fireEvent(screen.getByTestId('draw-canvas'), e)
}
const next = () => {
  advance(500)
  fireEvent.click(screen.getByRole('button', { name: /^(다음 사람|결과 보기)$/ }))
}
/** 한 사람이 ms 만에 맞힌다 */
const playRound = (ms: number) => {
  start()
  advance(ms)
  fireEvent.click(screen.getByRole('button', { name: '맞혔음' }))
}

test('제시어는 누르고 있는 동안만 보이고, 한 번 봐야 시작할 수 있다', () => {
  mount()
  expect(screen.getByText('그림으로 설명하기 가장 오래 걸리면 벌칙')).toBeTruthy()
  expect(screen.getByTestId('draw-secret').textContent).toBe('제시어 가림')
  expect(screen.queryByRole('button', { name: '시작' })).toBeNull()
  fireEvent.pointerDown(peekBtn())
  expect(screen.getByTestId('draw-secret').textContent).toBe(words[0])
  fireEvent.pointerUp(peekBtn())
  expect(screen.getByTestId('draw-secret').textContent).toBe('제시어 가림')
  expect(screen.getByRole('button', { name: '시작' })).toBeTruthy()
})

test('그리는 동안에는 제시어가 화면에 없다', () => {
  const { container } = mount()
  start()
  expect(screen.queryByTestId('draw-secret')).toBeNull()
  expect(container.textContent).not.toContain(words[0])
})

test('손가락으로 선을 그리고 지우기로 모두 지운다', () => {
  const { container } = mount()
  start()
  pen('pointerdown', 1, 10, 10)
  pen('pointermove', 1, 20, 20)
  pen('pointermove', 1, 30, 10)
  pen('pointerup', 1, 30, 10)
  pen('pointermove', 1, 99, 99) // 손을 뗀 뒤의 움직임은 그리지 않는다
  pen('pointerdown', 2, 5, 5)
  const lines = container.querySelectorAll('polyline')
  expect(lines).toHaveLength(2)
  expect(lines[0].getAttribute('points')?.split(' ')).toHaveLength(4)
  expect(lines[1].getAttribute('points')?.split(' ')).toHaveLength(2)
  fireEvent.click(screen.getByRole('button', { name: '지우기' }))
  expect(container.querySelectorAll('polyline')).toHaveLength(0)
})

test('맞혔어요를 누르면 걸린 시간이 기록되고 제시어가 공개된다', () => {
  mount()
  playRound(12300)
  expect(screen.getByTestId('draw-note').textContent).toBe(`제시어 ${words[0]} · 12.3초`)
  expect(screen.queryByRole('button', { name: '지우기' })).toBeNull()
  next()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[1].animalName)
  fireEvent.pointerDown(peekBtn())
  expect(screen.getByTestId('draw-secret').textContent).toBe(words[1])
})

test('지우기는 그림판 밖(시간 막대 옆)에 있고, 누르는 사람 안내가 보인다', () => {
  mount()
  start()
  const clearBtn = screen.getByRole('button', { name: '지우기' })
  expect(clearBtn.parentElement?.className).toBe('draw-top')
  expect(screen.getByTestId('draw-note').textContent).toBe('맞히면 그린 사람이 맞혔음 누르기')
})

test('60초가 넘으면 60초로 끝난다', () => {
  mount()
  start()
  advance(MAX_MS - 100)
  expect(screen.getByRole('button', { name: '맞혔음' })).toBeTruthy()
  advance(100)
  expect(screen.queryByRole('button', { name: '맞혔음' })).toBeNull()
  expect(screen.getByTestId('draw-note').textContent).toBe(`제시어 ${words[0]} · 60.0초 (시간 초과)`)
})

test('가장 오래 걸린 사람이 벌칙, onFinish 1회', () => {
  const { onFinish } = mount()
  playRound(8000)
  next()
  playRound(20000)
  next()
  playRound(15000)
  expect(screen.queryByRole('button', { name: '다음 사람' })).toBeNull()
  next()
  const items = screen.getAllByRole('listitem')
  expect(items[2].textContent).toContain(pieceLabel(order[1]))
  expect(items[2].className).toContain('rg-lose')
  expect(screen.getByRole('status').textContent).toBe(`${pieceLabel(order[1])}
20.0초로 가장 오래 걸림`)
  expect(haptic).toHaveBeenCalledTimes(1)
  advance(RECORD_END_MS - 1)
  expect(onFinish).not.toHaveBeenCalled()
  advance(1)
  advance(10000)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[1])
})

test('그림판은 touch-action: none', () => {
  const css = readFileSync(join(__dirname, '..', 'draw.css'), 'utf8')
  expect(/\.draw-canvas\s*\{([^}]*)\}/.exec(css)?.[1]).toMatch(/touch-action:\s*none/)
})

test('진행 중 언마운트하면 타이머가 정리된다', () => {
  const { onFinish, unmount } = mount()
  start()
  advance(1000)
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  advance(120000)
  expect(onFinish).not.toHaveBeenCalled()
})
