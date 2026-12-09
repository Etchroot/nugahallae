import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import type { Piece } from '../../../domain/pieces'
import { ImageGame } from '../ImageGame'
import { QUESTIONS } from '../logic'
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
const tap = (name: string | RegExp) => {
  advance(500)
  fireEvent.click(screen.getByRole('button', { name }))
}
const nameOf = (p: Piece) => new RegExp(`${p.colorName} ${p.animalName}`)
/** targets[i] = i번째 사람이 지목할 자리 */
const voteAll = (targets: number[]) => {
  for (const target of targets) {
    tap('준비 완료')
    tap(nameOf(order[target]))
  }
}

test('시작 전에 질문을 바꿀 수 있다', () => {
  render(<ImageGame order={order} onFinish={() => {}} rng={() => 0} now={now} />)
  expect(screen.getByTestId('image-question').textContent).toBe(QUESTIONS[0])
  tap('다른 질문')
  expect(screen.getByTestId('image-question').textContent).toBe(QUESTIONS[1])
})

test('자기 자신은 보기에 없고, 고르면 다음 사람의 넘겨받기 화면으로 간다', () => {
  render(<ImageGame order={order} onFinish={() => {}} rng={() => 0} now={now} />)
  tap('시작')
  tap('준비 완료')
  expect(screen.queryByRole('button', { name: nameOf(order[0]) })).toBeNull()
  expect(screen.getByRole('button', { name: nameOf(order[1]) })).toBeTruthy()
  tap(nameOf(order[2]))
  expect(screen.getByTestId('turn-label').textContent).toContain(`${order[1].animalName}에게 폰 넘기기`)
  expect(screen.queryByTestId('image-votes')).toBeNull()
})

test('가장 많이 지목된 사람이 벌칙, onFinish 1회', () => {
  const onFinish = vi.fn()
  render(<ImageGame order={order} onFinish={onFinish} rng={() => 0} now={now} />)
  tap('시작')
  voteAll([2, 2, 0])
  // 마지막 사람이 골라도 모두 모여 버튼을 누르기 전에는 득표를 열지 않는다
  expect(screen.queryByTestId('image-votes')).toBeNull()
  expect(screen.getByText('모두 함께 보기')).toBeTruthy()
  advance(10000)
  expect(screen.queryByTestId('image-votes')).toBeNull()
  tap('결과 같이 보기')
  expect(screen.getByTestId('image-votes').textContent).toContain('2표')
  expect(screen.queryByText('동점자 중 무작위')).toBeNull()
  // 득표 표는 저절로 넘어가지 않는다
  advance(10000)
  expect(screen.queryByRole('status')).toBeNull()
  expect(onFinish).not.toHaveBeenCalled()
  tap('벌칙 확인')
  expect(screen.getByRole('status').textContent).toBe(`${pieceLabel(order[2])}\n가장 많이 지목됨`)
  expect(screen.queryByRole('button', { name: '벌칙 확인' })).toBeNull()
  advance(END_EFFECT_MS)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[2])
  advance(10000)
  expect(onFinish).toHaveBeenCalledTimes(1)
})

test('동점이면 그중 무작위 + 안내 문구', () => {
  const onFinish = vi.fn()
  render(<ImageGame order={order} onFinish={onFinish} rng={() => 0.99} now={now} />)
  tap('시작')
  voteAll([1, 2, 0])
  tap('결과 같이 보기')
  expect(screen.getByText('동점자 중 무작위')).toBeTruthy()
  tap('벌칙 확인')
  expect(screen.getByRole('status').textContent).toContain('가장 많이 지목됨 (동점자 중 무작위)')
  advance(END_EFFECT_MS)
  expect(onFinish).toHaveBeenCalledWith(order[2])
})

test('언마운트하면 onFinish가 불리지 않는다', () => {
  const onFinish = vi.fn()
  const { unmount } = render(<ImageGame order={order} onFinish={onFinish} rng={() => 0} now={now} />)
  tap('시작')
  voteAll([1, 2, 0])
  tap('결과 같이 보기')
  tap('벌칙 확인')
  unmount()
  advance(10000)
  expect(onFinish).not.toHaveBeenCalled()
})

test('6명부터 득표 표를 두 줄로 나눈다', () => {
  const many = drawPieces(6, () => 0.5)
  render(<ImageGame order={many} onFinish={() => {}} rng={() => 0} now={now} />)
  tap('시작')
  for (let i = 0; i < many.length; i++) {
    tap('준비 완료')
    const target = many[(i + 1) % many.length]
    tap(new RegExp(`${target.colorName} ${target.animalName}`))
  }
  tap('결과 같이 보기')
  expect(screen.getByTestId('image-votes').className).toContain('image-dense')
})
