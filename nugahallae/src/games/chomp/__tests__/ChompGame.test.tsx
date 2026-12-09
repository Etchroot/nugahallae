import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces } from '../../../domain/pieces'
import { ChompGame } from '../ChompGame'
import { COLS } from '../logic'
import { END_EFFECT_MS } from '../../shared/timing'
import { haptic } from '../../../platform/sdk'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))

const order = drawPieces(3, () => 0.5)
const at = (r: number, c: number) => r * COLS + c

beforeEach(() => {
  vi.useFakeTimers()
  vi.mocked(haptic).mockClear()
})
afterEach(() => vi.useRealTimers())

const advance = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })
const cell = (i: number) => screen.getByTestId(`cell-${i}`) as HTMLButtonElement
const tap = (i: number) => fireEvent.click(cell(i))
const turn = () => screen.getByTestId('turn-label').textContent
const mount = (onFinish = vi.fn()) => {
  const view = render(<ChompGame order={order} onFinish={onFinish} />)
  return { onFinish, ...view }
}

test('규칙 띠, 차례, 초콜릿 20칸과 매운 조각 하나가 보인다', () => {
  mount()
  expect(screen.getByText('매운 조각을 먹으면 벌칙')).toBeTruthy()
  expect(turn()).toContain(order[0].animalName)
  expect(screen.getAllByRole('button')).toHaveLength(20)
  expect(screen.getAllByRole('button', { name: /^초콜릿 / })).toHaveLength(19)
  expect(screen.getByRole('button', { name: '매운 조각' }).className).toContain('chomp-hot')
  expect(screen.getByRole('button', { name: '초콜릿 4행 5열' })).toBe(cell(at(3, 4)))
})

test('한 칸을 고르면 오른쪽·아래쪽이 함께 사라지고 차례가 넘어간다', () => {
  mount()
  tap(at(2, 3))
  for (const i of [at(2, 3), at(2, 4), at(3, 3), at(3, 4)]) {
    expect(cell(i).className).toContain('chomp-gone')
    expect(cell(i).disabled).toBe(true)
  }
  expect(cell(at(2, 2)).className).not.toContain('chomp-gone')
  expect(cell(at(1, 4)).className).not.toContain('chomp-gone')
  expect(document.querySelectorAll('.chomp-gone')).toHaveLength(4)
  expect(turn()).toContain(order[1].animalName)
  // 사라진 칸을 다시 눌러도 차례는 그대로
  tap(at(3, 4))
  expect(turn()).toContain(order[1].animalName)
})

test('매운 조각을 먹으면 그 사람이 onFinish로 한 번, 진동 한 번', () => {
  const { onFinish } = mount()
  tap(at(3, 4))
  tap(at(0, 0))
  expect(screen.getByRole('status').textContent).toContain(order[1].animalName)
  expect(screen.getByRole('status').textContent).toContain('매운 조각을 먹음')
  expect(turn()).toContain(order[1].animalName)
  expect(haptic).toHaveBeenCalledTimes(1)
  expect(haptic).toHaveBeenCalledWith('error')
  advance(END_EFFECT_MS - 1)
  expect(onFinish).not.toHaveBeenCalled()
  advance(1)
  tap(at(0, 1)) // 끝난 뒤 입력은 무시
  advance(5000)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[1])
})

test('매운 조각만 남으면 안내가 바뀌고, 차례인 사람이 먹어 벌칙', () => {
  const { onFinish } = mount()
  tap(at(0, 1))
  tap(at(1, 0))
  expect(screen.getByText('매운 조각만 남음')).toBeTruthy()
  expect(document.querySelectorAll('.chomp-gone')).toHaveLength(19)
  expect(turn()).toContain(order[2].animalName)
  tap(at(0, 0))
  // 먹은 뒤에도 안내가 처음 문구로 되돌아가지 않는다
  expect(screen.getByText('매운 조각만 남음')).toBeTruthy()
  expect(screen.queryByText('고른 칸의 오른쪽·아래쪽도 사라짐')).toBeNull()
  advance(END_EFFECT_MS)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[2])
})

test('연출 중 언마운트하면 onFinish가 불리지 않는다', () => {
  const { onFinish, unmount } = mount()
  tap(at(0, 0))
  advance(200)
  unmount()
  advance(5000)
  expect(onFinish).not.toHaveBeenCalled()
})

test('사라질 때 0.2초 페이드, 칸 높이는 44px 이상, 5열 격자(css)', () => {
  const css = readFileSync(join(__dirname, '..', 'chomp.css'), 'utf8')
  const rule = css.match(/\.chomp-cell\s*\{([^}]*)\}/)?.[1] ?? ''
  expect(rule).toMatch(/transition:\s*opacity 200ms/)
  expect(Number(rule.match(/height:\s*(\d+)px/)?.[1])).toBeGreaterThanOrEqual(44)
  expect(css).toMatch(/\.chomp-gone\s*\{[^}]*opacity:\s*0/)
  expect(css).toMatch(/grid-template-columns:\s*repeat\(5,\s*minmax\(0,\s*1fr\)\)/)
})
