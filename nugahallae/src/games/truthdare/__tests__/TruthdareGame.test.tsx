import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces } from '../../../domain/pieces'
import { TruthdareGame } from '../TruthdareGame'
import { TRUTHS, DARES } from '../logic'
import { DONE_MS, HOLD_MS, SPIN_MS } from '../TruthdareGame'
import { getResultDetail } from '../../shared/resultDetail'
import { haptic } from '../../../platform/sdk'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))

const order = drawPieces(4, () => 0.5)
let t = 0
const now = () => t
const seq = (...v: number[]) => {
  let i = 0
  return () => v[Math.min(i++, v.length - 1)]
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.mocked(haptic).mockClear()
  t = 10_000
})
afterEach(() => vi.useRealTimers())

const adv = (ms: number) =>
  act(() => {
    t += ms
    vi.advanceTimersByTime(ms)
  })
const click = (name: string) => {
  adv(500)
  fireEvent.click(screen.getByRole('button', { name }))
}
const highlighted = () =>
  Array.from(document.querySelectorAll('.td-chip')).flatMap((el, i) =>
    el.classList.contains('td-hl') ? [i] : [],
  )
const mount = (rng: () => number, onFinish = vi.fn()) => {
  const r = render(<TruthdareGame order={order} onFinish={onFinish} rng={rng} now={now} />)
  return { onFinish, ...r }
}
// 선택=order[2](0.5), 진실 카드 0번(0), 바꾸기 카드 1번(0)
const R = () => seq(0.5, 0, 0, 0.5, 0.5)

test('규칙 띠와 시작 화면', () => {
  mount(R())
  expect(screen.getByText('걸리면 진실 질문이나 미션 수행')).toBeTruthy()
  expect(screen.getByRole('button', { name: '시작' })).toBeTruthy()
})

test('하이라이트는 2초 넘게 돌다 멈추고 1초 머문 뒤 걸린 사람이 나온다, haptic tap 1회', () => {
  mount(R())
  click('시작')
  expect(document.querySelectorAll('.td-hl')).toHaveLength(1)
  expect(SPIN_MS).toBeGreaterThanOrEqual(2000)
  expect(SPIN_MS).toBeLessThanOrEqual(3000)
  expect(HOLD_MS).toBe(1000)
  adv(SPIN_MS - 1)
  expect(haptic).not.toHaveBeenCalled()
  adv(1)
  // 멈춘 순간: 선택된 칸이 하이라이트된 채 잠깐 머문다
  expect(haptic).toHaveBeenCalledTimes(1)
  expect(haptic).toHaveBeenCalledWith('tap')
  expect(screen.queryByTestId('turn-label')).toBeNull()
  expect(highlighted()).toEqual([2])
  adv(HOLD_MS - 1)
  expect(screen.queryByTestId('turn-label')).toBeNull()
  adv(1)
  expect(screen.getByTestId('turn-label').textContent).toContain(`${order[2].colorName} ${order[2].animalName} 걸림`)
  expect(screen.getByRole('button', { name: '진실' })).toBeTruthy()
  expect(screen.getByRole('button', { name: '미션' })).toBeTruthy()
})

test('마지막 틱의 하이라이트가 선택된 사람과 같다(인원·rng 여러 경우)', () => {
  for (const n of [2, 3, 4, 5, 7, 10]) {
    for (const r of [0, 0.31, 0.5, 0.77, 0.9999]) {
      const ord = drawPieces(n, () => 0.5)
      const chosen = Math.min(n - 1, Math.floor(r * n))
      const { unmount } = render(
        <TruthdareGame order={ord} onFinish={() => {}} rng={seq(r, 0)} now={now} />,
      )
      adv(500)
      fireEvent.click(screen.getByRole('button', { name: '시작' }))
      adv(SPIN_MS)
      expect(highlighted(), `n=${n} r=${r}`).toEqual([chosen])
      unmount()
    }
  }
})

test('선택 범위: rng 0이면 첫 번째, 1에 가까우면 마지막 사람', () => {
  const a = mount(seq(0, 0))
  click('시작')
  adv(SPIN_MS + HOLD_MS)
  expect(screen.getByTestId('turn-label').textContent).toContain(`${order[0].colorName} ${order[0].animalName} 걸림`)
  a.unmount()
  mount(seq(0.9999, 0))
  click('시작')
  adv(SPIN_MS + HOLD_MS)
  expect(screen.getByTestId('turn-label').textContent).toContain(`${order[3].colorName} ${order[3].animalName} 걸림`)
})

test('진실을 고르면 진실 목록의 카드만, 미션이면 미션 목록의 카드만', () => {
  mount(seq(0.5, 0.9999))
  click('시작')
  adv(SPIN_MS + HOLD_MS)
  click('진실')
  expect(screen.getByText(TRUTHS[14])).toBeTruthy()
  expect(screen.queryByText(DARES[14])).toBeNull()
})

test('미션 카드', () => {
  mount(seq(0.5, 0.9999))
  click('시작')
  adv(SPIN_MS + HOLD_MS)
  click('미션')
  expect(screen.getByText(DARES[14])).toBeTruthy()
})

test('카드 바꾸기는 한 번만, 다른 카드가 나오고 이전 카드는 다시 안 나온다', () => {
  mount(seq(0.5, 0, 0, 0))
  click('시작')
  adv(SPIN_MS + HOLD_MS)
  click('진실')
  expect(screen.getByText(TRUTHS[0])).toBeTruthy()
  click('카드 바꾸기')
  expect(screen.queryByText(TRUTHS[0])).toBeNull()
  expect(screen.getByText(TRUTHS[1])).toBeTruthy()
  const b = screen.getByRole('button', { name: '카드 바꾸기' }) as HTMLButtonElement
  expect(b.disabled).toBe(true)
  adv(500)
  fireEvent.click(b)
  expect(screen.getByText(TRUTHS[1])).toBeTruthy()
})

test('완료 → 알림 없이 곧바로 걸린 말로 onFinish 1회', () => {
  const { onFinish } = mount(R())
  click('시작')
  adv(SPIN_MS + HOLD_MS)
  click('진실')
  click('완료')
  expect(screen.queryByRole('status')).toBeNull()
  expect(screen.getAllByTestId('turn-label')).toHaveLength(1)
  expect(getResultDetail().reason).toBe('룰렛에 걸림')
  adv(DONE_MS - 1)
  expect(onFinish).not.toHaveBeenCalled()
  adv(1)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[2])
  adv(5000)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(haptic).toHaveBeenCalledTimes(1)
})

test('연타 가드: 진실 버튼 더블탭이 카드 바꾸기까지 이어지지 않는다', () => {
  mount(seq(0.5, 0, 0, 0))
  click('시작')
  adv(SPIN_MS + HOLD_MS)
  adv(500)
  fireEvent.click(screen.getByRole('button', { name: '진실' }))
  expect(screen.getByText(TRUTHS[0])).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: '카드 바꾸기' }))
  expect(screen.getByText(TRUTHS[0])).toBeTruthy()
})

test('시작 연타는 한 번만 처리', () => {
  mount(seq(0.5, 0, 0))
  adv(500)
  const b = screen.getByRole('button', { name: '시작' })
  fireEvent.click(b)
  fireEvent.click(b)
  adv(SPIN_MS + HOLD_MS)
  expect(screen.getAllByTestId('turn-label')).toHaveLength(1)
  expect(haptic).toHaveBeenCalledTimes(1)
})

test('언마운트하면 하이라이트·오버레이 타이머가 정리되고 onFinish 미호출', () => {
  const { onFinish, unmount } = mount(R())
  click('시작')
  unmount()
  adv(5000)
  expect(onFinish).not.toHaveBeenCalled()
  expect(vi.getTimerCount()).toBe(0)
  const m2 = mount(R(), onFinish)
  click('시작')
  adv(SPIN_MS + HOLD_MS)
  click('진실')
  click('완료')
  m2.unmount()
  adv(5000)
  expect(onFinish).not.toHaveBeenCalled()
})
