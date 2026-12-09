import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, act, fireEvent, within, cleanup } from '@testing-library/react'
import { TDSMobileAITProvider } from '@toss/tds-mobile-ait'
import { PrepareScreen } from '../PrepareScreen'
import { PIECES } from '../../domain/pieces'
import type { Piece } from '../../domain/pieces'
import type { GameDefinition } from '../../games/types'

const game = { title: '돌림판', rule: '차례대로 돌려요. 걸리면 통과! 남으면 벌칙이에요.' } as unknown as GameDefinition

function setup(count = 4) {
  const onStart = vi.fn<(order: Piece[]) => void>()
  const onCountChosen = vi.fn<(n: number) => void>()
  render(
    <TDSMobileAITProvider brandPrimaryColor="#3182F6">
      <PrepareScreen game={game} initialCount={count} onCountChosen={onCountChosen} onStart={onStart} />
    </TDSMobileAITProvider>,
  )
  return { onStart, onCountChosen }
}

const cards = () => screen.getAllByTestId('piece-card')
const ids = () => cards().map((c) => c.getAttribute('data-piece-id')!)
const advance = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms) })

function renderRange(def: Partial<GameDefinition>, initialCount: number) {
  const onCountChosen = vi.fn<(n: number) => void>()
  render(
    <TDSMobileAITProvider brandPrimaryColor="#3182F6">
      <PrepareScreen
        game={{ title: 't', rule: 'r', ...def } as unknown as GameDefinition}
        initialCount={initialCount}
        onCountChosen={onCountChosen}
        onStart={() => {}}
      />
    </TDSMobileAITProvider>,
  )
  return { onCountChosen }
}
const minus = () => screen.getByLabelText('인원 줄이기') as HTMLButtonElement
const plus = () => screen.getByLabelText('인원 늘리기') as HTMLButtonElement
const shown = () => screen.getByTestId('player-count').textContent

test('minPlayers 3: 저장값 2도 3부터 보이고 −는 3에서 막힌다', () => {
  renderRange({ minPlayers: 3 }, 2)
  expect(shown()).toBe('3명')
  expect(minus()).toBeDisabled()
  fireEvent.click(plus())
  expect(shown()).toBe('4명')
  fireEvent.click(minus())
  expect(shown()).toBe('3명')
  expect(minus()).toBeDisabled()
})

test('maxPlayers 6: 저장값 8도 6으로 보이고 +는 막힌다, 건드리지 않고 시작하면 저장값을 바꾸지 않는다', () => {
  const { onCountChosen } = renderRange({ maxPlayers: 6, pieceMode: 'auto' }, 8)
  expect(shown()).toBe('6명')
  expect(plus()).toBeDisabled()
  fireEvent.click(screen.getByText('게임 시작'))
  expect(onCountChosen).not.toHaveBeenCalled()
})

test('범위 안에서 사용자가 바꾸면 저장한다', () => {
  const { onCountChosen } = renderRange({ maxPlayers: 6, pieceMode: 'auto' }, 8)
  fireEvent.click(minus())
  fireEvent.click(screen.getByText('게임 시작'))
  expect(onCountChosen).toHaveBeenCalledWith(5)
})

test('기본 범위는 2~10명(기존 게임 그대로)', () => {
  renderRange({}, 2)
  expect(minus()).toBeDisabled()
  cleanup()
  renderRange({}, 10)
  expect(plus()).toBeDisabled()
  expect(shown()).toBe('10명')
})

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => vi.useRealTimers())

test('규칙은 문장마다 줄을 바꿔 보여 준다', () => {
  setup(3)
  expect(screen.getByText('차례대로 돌려요')).toBeInTheDocument()
  expect(screen.getByText('걸리면 통과!')).toBeInTheDocument()
  expect(screen.getByText('남으면 벌칙이에요')).toBeInTheDocument()
})

test.each([2, 10])('들어오자마자 %i명이면 동물 %i마리가 바로 보인다(시작 단계 없음)', (n) => {
  setup(n)
  expect(cards()).toHaveLength(n)
  expect(new Set(ids()).size).toBe(n)
  expect(screen.getByText('1번째 사람 동물 선택')).toBeInTheDocument()
  expect(screen.queryByText('동물 고르기 시작')).not.toBeInTheDocument()
  expect(screen.queryByText('게임 시작')).not.toBeInTheDocument()
  expect(screen.queryByText('다시 선택')).not.toBeInTheDocument()
})

test('동물을 누르면 확인 없이 바로 체크되고 어두워지며(비활성) 다음 사람 차례가 된다', () => {
  setup(3)
  fireEvent.click(cards()[1])
  expect(screen.queryByText('확인했어요')).not.toBeInTheDocument()
  expect(cards()[1]).toBeDisabled()
  expect(cards()[1]).toHaveAttribute('aria-pressed', 'true')
  expect(cards()[1].className).toContain('sc-pick-taken')
  expect(within(cards()[1]).getByText('1번')).toBeInTheDocument()
  expect(cards()[0]).not.toBeDisabled()
  expect(cards()[0]).toHaveAttribute('aria-pressed', 'false')
  expect(screen.getByText('2번째 사람 동물 선택')).toBeInTheDocument()
})

test('여러 사람이 쉬지 않고 이어서 눌러도 모두 인정된다', () => {
  setup(3)
  fireEvent.click(cards()[0])
  fireEvent.click(cards()[1])
  fireEvent.click(cards()[2])
  expect(screen.getByText('선택 완료')).toBeInTheDocument()
  expect(within(cards()[2]).getByText('3번')).toBeInTheDocument()
})

test('모두 고르면 게임 시작 → onStart는 고른 순서의 동물 배열, 인원수는 그때 저장', async () => {
  const { onStart, onCountChosen } = setup(3)
  const names = ids()
  fireEvent.click(cards()[2])
  fireEvent.click(cards()[0])
  expect(screen.queryByText('게임 시작')).not.toBeInTheDocument()
  expect(onCountChosen).not.toHaveBeenCalled()
  fireEvent.click(cards()[1])
  await advance(400)
  fireEvent.click(screen.getByText('게임 시작'))
  expect(onStart).toHaveBeenCalledTimes(1)
  expect(onStart.mock.calls[0][0].map((p) => p.id)).toEqual([names[2], names[0], names[1]])
  expect(onCountChosen).toHaveBeenCalledWith(3)
})

test('다시 선택: 하나 이상 고른 뒤 보이고, 선택 초기화·같은 동물 집합·1번째 사람부터', () => {
  setup(3)
  const before = ids()
  fireEvent.click(cards()[1])
  fireEvent.click(cards()[0])
  fireEvent.click(screen.getByText('다시 선택'))
  expect(screen.getByText('1번째 사람 동물 선택')).toBeInTheDocument()
  expect(ids()).toEqual(before)
  expect(screen.queryByText('다시 선택')).not.toBeInTheDocument()
  expect(cards().every((c) => !(c as HTMLButtonElement).disabled)).toBe(true)
})

test('인원수를 바꾸면 동물 수가 바로 바뀌고, 보이던 동물은 그대로 남는다', () => {
  setup(3)
  const before = ids()
  fireEvent.click(plus())
  expect(cards()).toHaveLength(4)
  expect(ids().slice(0, 3)).toEqual(before)
  fireEvent.click(cards()[3])
  fireEvent.click(cards()[0])
  fireEvent.click(minus())
  // 사라진 4번째 동물의 선택은 풀리고, 남은 동물의 선택은 순서를 당겨 유지한다
  expect(cards()).toHaveLength(3)
  expect(within(cards()[0]).getByText('1번')).toBeInTheDocument()
  expect(screen.getByText('2번째 사람 동물 선택')).toBeInTheDocument()
})

test("pieceMode 'auto' 게임은 동물 카드 없이 게임 시작만, onStart는 인원수 길이의 동물 배열", async () => {
  const onStart = vi.fn<(order: Piece[]) => void>()
  const onCountChosen = vi.fn()
  const auto = { title: '손가락 룰렛', rule: '규칙', pieceMode: 'auto' } as unknown as GameDefinition
  render(
    <TDSMobileAITProvider brandPrimaryColor="#3182F6">
      <PrepareScreen game={auto} initialCount={4} onCountChosen={onCountChosen} onStart={onStart} />
    </TDSMobileAITProvider>,
  )
  expect(screen.getByText('동물 선택 없이 바로 시작')).toBeInTheDocument()
  expect(screen.queryAllByTestId('piece-card')).toHaveLength(0)
  fireEvent.click(screen.getByLabelText('인원 늘리기'))
  await advance(400)
  fireEvent.click(screen.getByText('게임 시작'))
  expect(onCountChosen).toHaveBeenCalledWith(5)
  expect(onStart).toHaveBeenCalledTimes(1)
  const got = onStart.mock.calls[0][0]
  expect(got).toHaveLength(5)
  expect(new Set(got.map((p) => p.id)).size).toBe(5)
})

test('직전 판 동물이 있으면 그대로 채워 두고 바로 시작할 수 있다', async () => {
  const onStart = vi.fn<(order: Piece[]) => void>()
  const last = PIECES.slice(2, 5)
  render(
    <TDSMobileAITProvider brandPrimaryColor="#3182F6">
      <PrepareScreen game={game} initialCount={8} initialOrder={[...last]} onCountChosen={() => {}} onStart={onStart} />
    </TDSMobileAITProvider>,
  )
  expect(shown()).toBe('3명')
  expect(screen.getByText('지난 판 그대로')).toBeInTheDocument()
  expect(ids()).toEqual(last.map((p) => p.id))
  await advance(400)
  fireEvent.click(screen.getByText('게임 시작'))
  expect(onStart.mock.calls[0][0].map((p) => p.id)).toEqual(last.map((p) => p.id))
})

test('직전 판 동물이 있어도 다시 선택하면 처음부터 고른다', () => {
  render(
    <TDSMobileAITProvider brandPrimaryColor="#3182F6">
      <PrepareScreen game={game} initialCount={4} initialOrder={PIECES.slice(0, 3)} onCountChosen={() => {}} onStart={() => {}} />
    </TDSMobileAITProvider>,
  )
  fireEvent.click(screen.getByText('다시 선택'))
  expect(screen.getByText('1번째 사람 동물 선택')).toBeInTheDocument()
  expect(cards()).toHaveLength(3)
})

test('직전 판 인원이 이 게임 범위 밖이면 이어받지 않는다', () => {
  render(
    <TDSMobileAITProvider brandPrimaryColor="#3182F6">
      <PrepareScreen
        game={{ title: 't', rule: 'r', minPlayers: 3 } as unknown as GameDefinition}
        initialCount={4}
        initialOrder={PIECES.slice(0, 2)}
        onCountChosen={() => {}}
        onStart={() => {}}
      />
    </TDSMobileAITProvider>,
  )
  expect(shown()).toBe('4명')
  expect(screen.getByText('1번째 사람 동물 선택')).toBeInTheDocument()
})

test('인원 +를 쉬지 않고 눌러도 누른 만큼 늘어난다', () => {
  setup(2)
  const p = plus()
  // 한 번에 묶여 처리돼도(화면이 다시 그려지기 전) 빠지지 않아야 한다
  act(() => {
    for (let i = 0; i < 5; i++) p.click()
  })
  expect(shown()).toBe('7명')
})

test('7명 이상이면 동물 카드를 4열로 놓는다', () => {
  setup(7)
  expect(cards()[0].parentElement!.className).toContain('sc-pieces-many')
})
