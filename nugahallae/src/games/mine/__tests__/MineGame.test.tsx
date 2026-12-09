import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { MINE_END_MS, MineGame } from '../MineGame'
import { makeField } from '../logic'
import { getResultDetail } from '../../shared/resultDetail'
import { haptic } from '../../../platform/sdk'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))
vi.mock('../../../platform/sound', () => ({ playSfx: vi.fn() }))

const order = drawPieces(3, () => 0.5)
const rng = () => 0
const field = makeField(rng)
const mines = field.map((m, i) => (m ? i : -1)).filter((i) => i >= 0)
const safe = field.map((m, i) => (m ? -1 : i)).filter((i) => i >= 0)
const label = (i: number) => `${Math.floor(i / 5) + 1}줄 ${(i % 5) + 1}번째 칸`
const cell = (i: number) => screen.getByRole('button', { name: label(i) })
const turn = () => screen.getByTestId('turn-label').textContent

beforeEach(() => {
  vi.useFakeTimers()
  vi.mocked(haptic).mockClear()
})
afterEach(() => vi.useRealTimers())

const advance = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })

test('규칙 띠·차례와 닫힌 칸 25개가 보인다', () => {
  render(<MineGame order={order} onFinish={() => {}} rng={rng} />)
  expect(screen.getByText(/숫자는 주변 지뢰 수\s+밟으면 벌칙/)).toBeTruthy()
  expect(turn()).toContain(order[0].animalName)
  expect(screen.getAllByRole('button')).toHaveLength(25)
  expect(screen.getByText('안전한 칸 22개 남음')).toBeTruthy()
})

test('안전한 칸을 열면 주변 지뢰 수가 보이고 차례가 넘어간다', () => {
  render(<MineGame order={order} onFinish={() => {}} rng={rng} />)
  fireEvent.click(cell(safe[0]))
  expect(screen.getByLabelText(new RegExp(`^${label(safe[0])} 주변 지뢰 \\d개$`))).toBeTruthy()
  expect(screen.getAllByRole('button')).toHaveLength(24)
  expect(turn()).toContain(order[1].animalName)
  expect(screen.getByText('안전한 칸 21개 남음')).toBeTruthy()
})

test('지뢰를 연 사람이 onFinish로 한 번 불리고 지뢰 3개가 모두 드러난다', () => {
  const onFinish = vi.fn()
  render(<MineGame order={order} onFinish={onFinish} rng={rng} />)
  fireEvent.click(cell(safe[0]))
  fireEvent.click(cell(safe[1]))
  fireEvent.click(cell(mines[0]))
  expect(screen.getByText(`${pieceLabel(order[2])} 지뢰 밟음`)).toBeTruthy()
  expect(screen.getAllByRole('img', { name: /지뢰$/ })).toHaveLength(3)
  // 드러난 지뢰를 가리는 알림 카드가 없고, 밟은 사람이 차례 표시에 그대로 남는다
  expect(document.querySelector('.rg-overlay')).toBeNull()
  expect(turn()).toContain(order[2].animalName)
  expect(getResultDetail().reason).toBe('지뢰 밟음')
  expect(haptic).toHaveBeenCalledTimes(1)
  // 끝난 뒤에는 남은 칸이 눌리지 않는다
  fireEvent.click(cell(safe[2]))
  expect(screen.queryByLabelText(new RegExp(`^${label(safe[2])} 주변`))).toBeNull()
  advance(MINE_END_MS - 1)
  expect(onFinish).not.toHaveBeenCalled()
  advance(1)
  advance(5000)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[2])
})

test('연출 도중 언마운트하면 onFinish를 부르지 않는다', () => {
  const onFinish = vi.fn()
  const { unmount } = render(<MineGame order={order} onFinish={onFinish} rng={rng} />)
  fireEvent.click(cell(mines[1]))
  advance(200)
  unmount()
  advance(5000)
  expect(onFinish).not.toHaveBeenCalled()
})
