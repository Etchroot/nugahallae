import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { SequenceGame } from '../SequenceGame'
import { MAX_LEN, PADS, START_LEN, makeSequence, showMs } from '../logic'
import { RECORD_END_MS } from '../../shared/timing'
import { notePitch, playSfx } from '../../../platform/sound'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))
vi.mock('../../../platform/sound', async (orig) => ({
  ...(await orig<typeof import('../../../platform/sound')>()),
  playSfx: vi.fn(),
}))

const seeded = (s: number) => () => {
  s = (s * 1664525 + 1013904223) % 4294967296
  return s / 4294967296
}
const order = drawPieces(3, () => 0.5)
// 사람마다 새 순서: 컴포넌트와 같은 씨앗으로 차례대로 뽑는다
const seqRng = seeded(21)
const seqs = order.map(() => makeSequence(seqRng))
const seq = seqs[0]
let clock = 0
const now = () => clock

beforeEach(() => {
  vi.useFakeTimers()
  vi.mocked(playSfx).mockClear()
  clock = 0
})
afterEach(() => vi.useRealTimers())

const advance = (ms: number) => {
  clock += ms
  act(() => { vi.advanceTimersByTime(ms) })
}
const mount = (onFinish = vi.fn()) => {
  const view = render(<SequenceGame order={order} onFinish={onFinish} rng={seeded(21)} now={now} />)
  return { onFinish, ...view }
}
const pad = (i: number) => screen.getByTestId(`sequence-pad-${i}`)
const press = (i: number) => fireEvent.pointerDown(pad(i))
const start = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: '시작' }))
}
const next = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: /^(다음 사람|결과 보기)$/ }))
}
/** 길이 from부터 clear개 단계를 통과한 뒤 다음 단계 첫 칸에서 틀린다 */
const playUntilFail = (clear: number, person = 0) => {
  const own = seqs[person]
  start()
  let len = START_LEN
  for (let c = 0; c < clear; c++, len++) {
    advance(showMs(len))
    for (let k = 0; k < len; k++) press(own[k])
  }
  advance(showMs(len))
  press((own[0] + 1) % PADS)
}

test('규칙 띠·차례·시작 버튼, 칸 4개', () => {
  mount()
  expect(screen.getByText('깜빡인 순서대로 누르기 가장 짧으면 벌칙')).toBeTruthy()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[0].animalName)
  expect(screen.getByRole('button', { name: '시작' })).toBeTruthy()
  for (let i = 0; i < PADS; i++) expect(pad(i)).toBeTruthy()
})

test('순서대로 깜빡이며 칸마다 다른 음이 나고, 보여 주는 동안의 입력은 무시된다', () => {
  mount()
  start()
  press(seq[0])
  expect(screen.getByTestId('sequence-status').textContent).toBe('순서 보기 (3개)')
  advance(showMs(START_LEN))
  const notes = vi.mocked(playSfx).mock.calls.filter((c) => c[0] === 'note')
  expect(notes.map((c) => c[1]?.pitch)).toEqual(seq.slice(0, START_LEN).map((p) => notePitch(p)))
  expect(screen.getByTestId('sequence-status').textContent).toBe('따라 누르기 0 / 3')
  expect(screen.getByTestId('sequence-status').className).toContain('sequence-go')
  press(seq[0])
  expect(screen.getByTestId('sequence-status').textContent).toBe('따라 누르기 1 / 3')
})

test('맞히면 하나 길어지고, 틀리면 통과한 길이가 기록된다', () => {
  mount()
  playUntilFail(2)
  expect(screen.getByTestId('sequence-status').textContent).toBe('4개까지 통과')
  expect(screen.getByRole('button', { name: /다음 사람/ })).toBeTruthy()
})

test('최대 10개까지 통과하면 바로 끝난다', () => {
  mount()
  start()
  for (let len = START_LEN; len <= MAX_LEN; len++) {
    advance(showMs(len))
    for (let k = 0; k < len; k++) press(seq[k])
  }
  expect(screen.getByTestId('sequence-status').textContent).toBe('10개까지 통과')
})

test('끝까지: 통과 길이가 가장 짧은 사람이 onFinish로 한 번', () => {
  const { onFinish } = mount()
  playUntilFail(1) // 3
  next()
  playUntilFail(0, 1) // 0
  next()
  playUntilFail(2, 2) // 4
  next()
  const items = screen.getAllByRole('listitem')
  expect(items[2].textContent).toContain(pieceLabel(order[1]))
  expect(items[2].textContent).toContain('통과 못 함')
  expect(screen.getByRole('status').textContent).toBe(`${pieceLabel(order[1])}\n하나도 통과 못 함`)
  advance(RECORD_END_MS - 1)
  expect(onFinish).not.toHaveBeenCalled()
  advance(1)
  advance(5000)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[1])
})

test('보여 주는 도중 언마운트하면 타이머가 남지 않는다', () => {
  const { onFinish, unmount } = mount()
  start()
  advance(700)
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  advance(20000)
  expect(onFinish).not.toHaveBeenCalled()
})

test('다음 사람에게는 새 순서가 깜빡인다', () => {
  mount()
  playUntilFail(0)
  next()
  vi.mocked(playSfx).mockClear()
  start()
  expect(screen.getByTestId('sequence-status').className).not.toContain('sequence-go')
  advance(showMs(START_LEN))
  const notes = vi.mocked(playSfx).mock.calls.filter((c) => c[0] === 'note')
  expect(notes.map((c) => c[1]?.pitch)).toEqual(seqs[1].slice(0, START_LEN).map((p) => notePitch(p)))
  expect(seqs[1]).not.toEqual(seqs[0])
})
