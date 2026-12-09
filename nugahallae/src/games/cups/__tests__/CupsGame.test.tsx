import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { CupsGame, REVEAL_MS, SHOW_MS } from '../CupsGame'
import { MAX_STAGE, SLOT_NAMES, makeStageSets, slotsAfter } from '../logic'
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
/** 사람마다 받는 문제 */
const sets = makeStageSets(2, seeded(11))
let clock = 0
const now = () => clock

beforeEach(() => {
  vi.useFakeTimers()
  clock = 0
})
afterEach(() => vi.useRealTimers())

const run = (ms: number) => {
  for (let k = 0; k < ms; k += 16) {
    clock += 16
    act(() => { vi.advanceTimersByTime(16) })
  }
}
const mount = (onFinish = vi.fn()) => {
  render(<CupsGame order={order} onFinish={onFinish} rng={seeded(11)} now={now} />)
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
/** s단계(0부터)가 다 섞일 때까지 기다린 뒤, 맞는(또는 틀린) 컵을 누른다 */
const answer = (s: number, right: boolean, who = 0, thinkMs = 0) => {
  const st = sets[who][s]
  run(SHOW_MS + st.swaps.length * st.ms + 64)
  expect(screen.getByTestId('cups-note').textContent).toBe('공 든 컵 선택 · 동점은 빠른 순')
  clock += thinkMs
  const slots = slotsAfter(st.swaps, st.swaps.length)
  const cup = right ? st.ball : (st.ball + 1) % 3
  fireEvent.click(screen.getByRole('button', { name: `${SLOT_NAMES[slots[cup]]} 컵` }))
}

test('시작하면 공을 보여 주고, 섞는 동안에는 고를 수 없다', () => {
  mount()
  expect(screen.getByText('공 든 컵 찾기 적게 맞히면 벌칙')).toBeTruthy()
  start()
  expect(screen.getByTestId('cups-ball')).toBeTruthy()
  run(SHOW_MS + 64)
  expect(screen.queryByTestId('cups-ball')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: '왼쪽 컵' }))
  expect(screen.getByTestId('cups-note').textContent).toBe('1단계: 섞는 중')
})

test('맞히면 다음 단계, 틀리면 끝. 적게 맞힌 사람이 onFinish로 한 번', () => {
  const onFinish = mount()
  // 첫 사람: 2단계까지 맞히고 3단계에서 틀림
  start()
  answer(0, true)
  expect(screen.getByTestId('cups-note').textContent).toBe('정답')
  run(REVEAL_MS + 32)
  answer(1, true)
  run(REVEAL_MS + 32)
  answer(2, false)
  expect(screen.getByTestId('cups-note').textContent).toBe('오답, 여기 있었음')
  run(REVEAL_MS + 32)
  expect(screen.getByTestId('cups-note').textContent).toBe('맞힌 단계 2')
  next()
  // 둘째 사람: 첫 단계에서 틀림
  expect(screen.getByTestId('turn-label').textContent).toContain(order[1].animalName)
  start()
  answer(0, false, 1)
  run(REVEAL_MS + 32)
  expect(screen.getByTestId('cups-note').textContent).toBe('맞힌 단계 0')
  next()
  const items = screen.getAllByRole('listitem')
  expect(items[1].textContent).toContain(pieceLabel(order[1]))
  expect(items[1].textContent).toContain('0단계')
  act(() => { vi.advanceTimersByTime(RECORD_END_MS + 5000) })
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[1])
})

test('사람마다 문제가 달라 앞사람의 정답 자리를 그대로 누르면 통하지 않는다', () => {
  const key = (who: number) => sets[who].map((st) => `${st.ball}:${st.swaps.map((p) => p.join('')).join(',')}`)
  expect(key(1)).not.toEqual(key(0))
  // 교환 횟수·속도(난이도)는 같다
  expect(sets[1].map((st) => [st.swaps.length, st.ms])).toEqual(sets[0].map((st) => [st.swaps.length, st.ms]))
  mount()
  expect(screen.getByText('시작하면 공 든 컵을 잠깐 보여 줌')).toBeTruthy()
  start()
  answer(0, false)
  run(REVEAL_MS + 32)
  next()
  // 둘째 사람의 문제는 둘째 묶음으로 풀어야 맞는다
  start()
  answer(0, true, 1)
  expect(screen.getByTestId('cups-note').textContent).toBe('정답')
})

test('맞힌 단계가 같으면 마지막에 늦게 고른 사람이 벌칙(무작위 아님)', () => {
  const onFinish = mount()
  start()
  answer(0, false, 0, 3000)
  run(REVEAL_MS + 32)
  next()
  start()
  answer(0, false, 1, 500)
  run(REVEAL_MS + 32)
  next()
  const items = screen.getAllByRole('listitem')
  expect(items[1].textContent).toContain(pieceLabel(order[0]))
  expect(screen.getByRole('status').textContent).toBe(`${pieceLabel(order[0])}\n한 번도 못 맞힘`)
  act(() => { vi.advanceTimersByTime(RECORD_END_MS + 5000) })
  expect(onFinish).toHaveBeenCalledWith(order[0])
})

test('8단계를 모두 맞히면 거기서 끝난다', () => {
  mount()
  start()
  for (let s = 0; s < MAX_STAGE; s++) {
    answer(s, true)
    run(REVEAL_MS + 32)
  }
  expect(screen.getByTestId('cups-note').textContent).toBe('끝까지 다 맞힘')
  expect(screen.getByRole('button', { name: '다음 사람' })).toBeTruthy()
})

test('진행 중 언마운트 → 타이머 정리, onFinish 없음', () => {
  const onFinish = vi.fn()
  const { unmount } = render(<CupsGame order={order} onFinish={onFinish} now={now} />)
  start()
  run(1200)
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  act(() => { vi.advanceTimersByTime(30000) })
  expect(onFinish).not.toHaveBeenCalled()
})
