import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { HideGame } from '../HideGame'
import { OPEN_MS, SPOTS, openOrder } from '../logic'
import { END_EFFECT_MS } from '../../shared/timing'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))

const order = drawPieces(3, () => 0.5)
let t = 0
const now = () => t

beforeEach(() => {
  vi.useFakeTimers()
  t = 10000
})
afterEach(() => vi.useRealTimers())

const advance = (ms: number) =>
  act(() => {
    t += ms
    vi.advanceTimersByTime(ms)
  })
const tap = (name: string) => {
  advance(500)
  fireEvent.click(screen.getByRole('button', { name }))
}
const hideAll = (spots: number[]) => {
  for (const s of spots) {
    tap('준비 완료')
    tap(SPOTS[s].name)
  }
}
/** 모두 숨은 뒤 술래를 출발시킨다 */
const hideAndSeek = (spots: number[]) => {
  hideAll(spots)
  tap('술래 출발')
}
const spotText = (i: number) => screen.getByTestId(`hide-spot-${i}`).textContent

// rng 0일 때 술래가 여는 순서
const seq = openOrder(() => 0)

test('고르면 다음 사람의 넘겨받기 화면으로 가고 숨은 곳은 보이지 않는다', () => {
  render(<HideGame order={order} onFinish={() => {}} rng={() => 0} now={now} />)
  expect(screen.getByText('술래가 처음 찾은 사람이 벌칙')).toBeTruthy()
  tap('준비 완료')
  expect(screen.getAllByRole('button')).toHaveLength(5)
  tap('옷장')
  expect(screen.getByTestId('turn-label').textContent).toContain(`${order[1].animalName}에게 폰 넘기기`)
  expect(screen.queryByRole('button', { name: '옷장' })).toBeNull()
})

test('술래가 0.8초마다 한 곳씩 열고, 빈 곳은 "아무도 없음", 찾으면 그 사람이 벌칙', () => {
  const onFinish = vi.fn()
  render(<HideGame order={order} onFinish={onFinish} rng={() => 0} now={now} />)
  // 모두 세 번째로 열리는 곳에 숨되, 한 명만 숨는다
  hideAndSeek([seq[2], seq[4], seq[4]])
  expect(spotText(seq[0])).not.toContain('아무도 없음')
  advance(OPEN_MS)
  expect(spotText(seq[0])).toContain('아무도 없음')
  expect(spotText(seq[1])).not.toContain('아무도 없음')
  advance(OPEN_MS)
  expect(spotText(seq[1])).toContain('아무도 없음')
  expect(screen.queryByRole('status')).toBeNull()
  advance(OPEN_MS)
  expect(spotText(seq[2])).toContain('여기 있음')
  expect(screen.getByRole('status').textContent).toBe(`${pieceLabel(order[0])}\n들킴`)
  advance(END_EFFECT_MS)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[0])
  advance(OPEN_MS * 10)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(spotText(seq[3])).not.toContain('아무도 없음')
})

test('마지막 사람이 숨어도 술래 출발을 누르기 전에는 열지 않는다', () => {
  const onFinish = vi.fn()
  render(<HideGame order={order} onFinish={onFinish} rng={() => 0} now={now} />)
  hideAll([seq[0], seq[1], seq[2]])
  expect(screen.getByText('모두 함께 보기')).toBeTruthy()
  advance(OPEN_MS * 10)
  expect(spotText(seq[0])).not.toContain('여기 있음')
  expect(onFinish).not.toHaveBeenCalled()
  tap('술래 출발')
  expect(screen.queryByRole('button', { name: '술래 출발' })).toBeNull()
  advance(OPEN_MS)
  expect(spotText(seq[0])).toContain('여기 있음')
})

test('같은 곳에 여럿이 숨었으면 그중 무작위 + 표시', () => {
  const onFinish = vi.fn()
  render(<HideGame order={order} onFinish={onFinish} rng={() => 0} now={now} />)
  hideAndSeek([seq[0], seq[0], seq[3]])
  advance(OPEN_MS)
  expect(screen.getByRole('status').textContent).toBe(`${pieceLabel(order[0])}\n들킴 (같이 숨은 사람 중 무작위)`)
  advance(END_EFFECT_MS)
  expect(onFinish).toHaveBeenCalledWith(order[0])
})

test('언마운트하면 onFinish가 불리지 않는다', () => {
  const onFinish = vi.fn()
  const { unmount } = render(<HideGame order={order} onFinish={onFinish} rng={() => 0} now={now} />)
  hideAndSeek([0, 1, 2])
  unmount()
  advance(OPEN_MS * 10)
  expect(onFinish).not.toHaveBeenCalled()
})
