import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { DartGame } from '../DartGame'
import { LIMIT_MS, aimAt, distanceOf, makeSway, rephase, scoreOf } from '../logic'
import { RECORD_END_MS } from '../../shared/timing'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))

const order = drawPieces(2, () => 0.5)
const sway = rephase(makeSway(() => 0.5), () => 0.5)
const scoreAt = (ms: number) => scoreOf(distanceOf(aimAt(sway, ms)))
/** from 이후(10ms 단위) 조건에 맞는 첫 시각 */
const findTime = (from: number, ok: (score: number) => boolean) => {
  for (let t = from; t < from + 6000; t += 10) if (ok(scoreAt(t))) return t
  throw new Error('조건에 맞는 시각이 없다')
}
/** 조건에 맞는 시각 세 개(서로 300ms 이상 떨어짐) */
const threeTimes = (ok: (score: number) => boolean) => {
  const a = findTime(300, ok)
  const b = findTime(a + 300, ok)
  return [a, b, findTime(b + 300, ok)]
}

let clock = 0
const now = () => clock

beforeEach(() => {
  vi.useFakeTimers()
  clock = 0
})
afterEach(() => vi.useRealTimers())

const advance = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })
const mount = (onFinish = vi.fn()) => {
  render(<DartGame order={order} onFinish={onFinish} rng={() => 0.5} now={now} />)
  return onFinish
}
const start = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: '시작' }))
  return clock
}
/** 시작 후 times(ms)에 한 발씩 던진다 */
const throwAt = (t0: number, times: number[]) => {
  for (const t of times) {
    const d = t0 + t - clock
    clock += d
    advance(d)
    fireEvent.pointerDown(screen.getByRole('button', { name: '던지기' }))
  }
}
const next = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: /^(다음 사람|결과 보기)$/ }))
}
const shots = () => screen.getAllByTestId('dart-shot').map((e) => e.textContent)

test('규칙 띠·차례·시작 버튼과 과녁이 보인다', () => {
  mount()
  expect(screen.getByText('세 발 합이 가장 낮으면 벌칙')).toBeTruthy()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[0].animalName)
  expect(screen.getByRole('button', { name: '시작' })).toBeTruthy()
  expect(screen.getByTestId('dart-board')).toBeTruthy()
  expect(shots()).toEqual(['-', '-', '-'])
})

test('누른 순간의 조준점 위치로 점수가 정해지고, 합이 낮은 사람이 벌칙', () => {
  const onFinish = mount()
  const hi = threeTimes((s) => s >= 6)
  throwAt(start(), hi)
  expect(shots()).toEqual(hi.map((t) => String(scoreAt(t))))
  const hiSum = hi.reduce((a, t) => a + scoreAt(t), 0)
  expect(screen.getByText(`합계 ${hiSum}점`)).toBeTruthy()
  expect(screen.queryByRole('button', { name: '던지기' })).toBeNull()
  next()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[1].animalName)
  const lo = threeTimes((s) => s <= 3)
  throwAt(start(), lo)
  const loSum = lo.reduce((a, t) => a + scoreAt(t), 0)
  expect(loSum).toBeLessThan(hiSum)
  expect(screen.queryByRole('button', { name: '다음 사람' })).toBeNull()
  next()
  const items = screen.getAllByRole('listitem')
  expect(items[1].textContent).toContain(pieceLabel(order[1]))
  expect(items[1].className).toContain('rg-lose')
  expect(screen.getByRole('status').textContent).toContain(`합계 ${loSum}점으로 가장 낮음`)
  advance(RECORD_END_MS - 1)
  expect(onFinish).not.toHaveBeenCalled()
  advance(5000)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[1])
})

test('연달아 눌린 입력은 한 발만 나간다', () => {
  mount()
  const t0 = start()
  throwAt(t0, [500])
  clock += 100
  fireEvent.pointerDown(screen.getByRole('button', { name: '던지기' }))
  expect(shots().filter((s) => s !== '-')).toHaveLength(1)
  clock += 200
  fireEvent.pointerDown(screen.getByTestId('dart-board'))
  expect(shots().filter((s) => s !== '-')).toHaveLength(2)
})

test('제한 시간이 지나면 남은 발은 0점으로 끝난다', () => {
  mount()
  const t0 = start()
  throwAt(t0, [500])
  clock = t0 + LIMIT_MS
  advance(32)
  expect(screen.getByText(`시간 초과 · 합계 ${scoreAt(500)}점`)).toBeTruthy()
  expect(screen.getByRole('button', { name: '다음 사람' })).toBeTruthy()
})

test('남은 시간 막대가 줄어들고, 시작 전에는 제한 시간을 알려 준다', () => {
  mount()
  expect(screen.getByText('20초 안에 세 발')).toBeTruthy()
  const t0 = start()
  clock = t0 + LIMIT_MS / 2
  advance(16)
  expect(screen.getByTestId('dart-time').style.width).toBe('50%')
})

test('조준점 출발 위치는 사람마다 새로 뽑는다(빠르기는 같음)', () => {
  const base = makeSway(() => 0.5)
  const a = rephase(base, () => 0.1)
  const b = rephase(base, () => 0.7)
  expect([a.px, a.py]).toEqual([base.px, base.py])
  expect(a.phx).not.toBe(b.phx)
  const seq = [0.5, 0.5, 0.5, 0.5, 0.1, 0.1, 0.7, 0.7]
  let i = 0
  render(<DartGame order={order} onFinish={vi.fn()} rng={() => seq[i++] ?? 0.5} now={now} />)
  const t0 = start()
  clock = t0 + 100
  advance(16)
  const first = screen.getByTestId('dart-aim').getAttribute('transform')
  throwAt(t0, [300, 600, 900])
  next()
  const t1 = start()
  clock = t1 + 100
  advance(16)
  expect(screen.getByTestId('dart-aim').getAttribute('transform')).not.toBe(first)
})

test('진행 중 언마운트하면 타이머가 남지 않고 onFinish도 없다', () => {
  const onFinish = vi.fn()
  const { unmount } = render(<DartGame order={order} onFinish={onFinish} rng={() => 0.5} now={now} />)
  start()
  advance(300)
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  advance(30000)
  expect(onFinish).not.toHaveBeenCalled()
})
