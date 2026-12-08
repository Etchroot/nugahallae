import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { PegsGame } from '../PegsGame'
import { ROWS, STEP_MS } from '../logic'
import { RECORD_END_MS } from '../../shared/timing'
import { haptic } from '../../../platform/sdk'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))
vi.mock('../../../platform/sound', () => ({ playSfx: vi.fn() }))

const order = drawPieces(2, () => 0.5)
// 칸 점수는 처음 7번의 rng로 정해진다: 1,2,3,4,5,1,2
const SCORE_SEED = [0.0, 0.2, 0.4, 0.6, 0.8, 0.0, 0.2]
let queue: number[] = []
let rest = 0.1
const rng = () => (queue.length > 0 ? (queue.shift() as number) : rest)
let clock = 0
const now = () => clock

beforeEach(() => {
  vi.useFakeTimers()
  vi.mocked(haptic).mockClear()
  clock = 0
  queue = [...SCORE_SEED]
  rest = 0.1
})
afterEach(() => vi.useRealTimers())

const tick = (ms: number) => {
  clock += ms
  act(() => { vi.advanceTimersByTime(16) })
}
const start = (i: number) => screen.getByRole('button', { name: `${i + 1}번 자리` }) as HTMLButtonElement
/** dir < 0.5면 계속 왼쪽, 아니면 계속 오른쪽으로 튕긴다 */
const drop = (i: number, dir: number) => {
  rest = dir
  clock += 500
  fireEvent.click(start(i))
  tick((ROWS + 1) * STEP_MS)
}
const next = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: /^(다음 사람|결과 보기)$/ }))
}
const mount = (onFinish = vi.fn()) => {
  const view = render(<PegsGame order={order} onFinish={onFinish} rng={rng} now={now} />)
  return { onFinish, ...view }
}

test('규칙 띠·차례·출발 자리 7개·칸 점수가 보인다', () => {
  mount()
  expect(screen.getByText('두 번 떨어뜨려 합이 낮으면 벌칙')).toBeTruthy()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[0].animalName)
  expect(screen.getAllByRole('button', { name: /번 자리$/ })).toHaveLength(7)
  expect(screen.getAllByTestId('pegs-score').map((el) => el.textContent)).toEqual(['1', '2', '3', '4', '5', '1', '2'])
  expect(screen.getByText('떨어뜨릴 자리 선택 (1/2)')).toBeTruthy()
})

test('공은 0.15초마다 한 줄씩 내려오고 그동안 자리 버튼은 잠긴다', () => {
  mount()
  fireEvent.click(start(3))
  const ball = () => screen.getByTestId('pegs-ball')
  expect(ball().dataset.step).toBe('0')
  expect(ball().dataset.x).toBe('6')
  expect(start(0).disabled).toBe(true)
  tick(STEP_MS)
  expect(ball().dataset.step).toBe('1')
  expect(ball().dataset.x).toBe('5')
  tick(STEP_MS * 2)
  expect(ball().dataset.step).toBe('3')
  expect(ball().dataset.x).toBe('3')
  tick(STEP_MS * 4 - 1)
  expect(ball().dataset.step).toBe('6')
  expect(screen.queryByText(/한 번 더/)).toBeNull()
  tick(1)
  // 3번 자리에서 왼쪽으로만 튕기면 0번 칸(1점)
  expect(screen.getByText('1점. 한 번 더 선택 (2/2)')).toBeTruthy()
  expect(start(0).disabled).toBe(false)
})

test('두 번의 합이 가장 낮은 사람이 onFinish로 한 번 불린다', () => {
  const { onFinish } = mount()
  drop(3, 0.1) // 0번 칸 1점
  drop(3, 0.9) // 6번 칸 2점
  expect(screen.getByText('1점 + 2점 = 합 3점')).toBeTruthy()
  expect(start(2).disabled).toBe(true)
  next()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[1].animalName)
  expect(screen.queryByTestId('pegs-ball')).toBeNull()
  drop(6, 0.1) // 12 → 6: 3번 칸 4점
  drop(6, 0.1)
  expect(screen.getByText('4점 + 4점 = 합 8점')).toBeTruthy()
  expect(screen.getByRole('button', { name: '결과 보기' })).toBeTruthy()
  next()
  const items = screen.getAllByRole('listitem')
  expect(items[1].textContent).toContain(pieceLabel(order[0]))
  expect(screen.getByText(`${pieceLabel(order[0])} 합 3점, 가장 낮음`)).toBeTruthy()
  expect(haptic).toHaveBeenCalledTimes(1)
  act(() => { vi.advanceTimersByTime(RECORD_END_MS - 1) })
  expect(onFinish).not.toHaveBeenCalled()
  act(() => { vi.advanceTimersByTime(1) })
  act(() => { vi.advanceTimersByTime(5000) })
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[0])
})

test('떨어지는 도중 언마운트하면 타이머가 남지 않는다', () => {
  const { onFinish, unmount } = mount()
  fireEvent.click(start(1))
  tick(300)
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  act(() => { vi.advanceTimersByTime(5000) })
  expect(onFinish).not.toHaveBeenCalled()
})
