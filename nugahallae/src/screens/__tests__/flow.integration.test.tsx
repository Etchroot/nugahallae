import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, act, fireEvent, cleanup } from '@testing-library/react'
import { TDSMobileAITProvider } from '@toss/tds-mobile-ait'

let backHandler: (() => void) | null = null
const store = new Map<string, string>()
vi.mock('../../platform/sdk', () => ({
  onBack: (h: () => void) => {
    backHandler = h
    return () => {
      backHandler = null
    }
  },
  closeApp: () => {},
  getUserKey: async () => null,
  haptic: vi.fn(async () => {}),
  storageGet: async (k: string) => store.get(k) ?? null,
  storageSet: async (k: string, v: string) => {
    store.set(k, v)
  },
}))

// TDS ConfirmDialog는 jsdom에서 언마운트 시 실패해서 얇은 대역으로 바꾼다(App.test.tsx와 동일).
vi.mock('../../components/ConfirmDialog', () => ({
  ConfirmDialog: (p: {
    open: boolean
    title: string
    confirmLabel: string
    cancelLabel: string
    onConfirm: () => void
    onCancel: () => void
  }) =>
    p.open ? (
      <div role="dialog" aria-label={p.title}>
        <p>{p.title}</p>
        <button onClick={p.onCancel}>{p.cancelLabel}</button>
        <button onClick={p.onConfirm}>{p.confirmLabel}</button>
      </div>
    ) : null,
}))

import App from '../../App'
import { haptic } from '../../platform/sdk'
import { END_EFFECT_MS } from '../../games/shared/timing'

function renderApp() {
  return render(
    <TDSMobileAITProvider brandPrimaryColor="#3182F6">
      <App />
    </TDSMobileAITProvider>,
  )
}

const flush = () => act(async () => { await vi.advanceTimersByTimeAsync(0) })
// act 하나 안에서는 렌더/이펙트가 끝까지 밀리지 않으므로 잘게 나눠 진행한다.
async function advance(ms: number) {
  for (let t = 0; t < ms; t += 100) await act(async () => { await vi.advanceTimersByTimeAsync(100) })
}

function setPlayers(n: number) {
  const plus = screen.getByLabelText('인원 늘리기')
  const minus = screen.getByLabelText('인원 줄이기')
  for (let i = 0; i < 12; i++) fireEvent.click(minus)
  for (let i = 2; i < n; i++) fireEvent.click(plus)
}

function pickGame(title: string, players?: number) {
  fireEvent.click(screen.getByText(title))
  if (players !== undefined) setPlayers(players)
}

async function drawAll(n: number) {
  for (let i = 1; i <= n; i++) {
    expect(screen.getByText(`${i}번째 사람 동물 선택`)).toBeInTheDocument()
    fireEvent.click(screen.getAllByTestId('piece-card').find((c) => !(c as HTMLButtonElement).disabled)!)
  }
}

async function playRoulette(n: number) {
  for (let r = 0; r < n - 1; r++) {
    fireEvent.click(screen.getByRole('button', { name: '돌리기' }))
    await advance(7000 + END_EFFECT_MS + 100)
  }
  await advance(10000)
}

beforeEach(() => {
  vi.useFakeTimers()
  store.clear()
  vi.mocked(haptic).mockClear()
})
afterEach(() => vi.useRealTimers())

test('홈 → 돌림판 → 3명 말 뽑기 → 시작 → 끝까지 → 결과에 "걸렸다!", 벌칙 줄은 없다', async () => {
  renderApp()
  await flush()
  pickGame('돌림판', 3)
  await drawAll(3)
  fireEvent.click(screen.getByText('게임 시작'))
  await act(async () => { await vi.dynamicImportSettled() }) // 게임 화면 코드를 다 받을 때까지
  await advance(100)
  await playRoulette(3)
  expect(screen.getByText(/벌칙 확정/)).toBeInTheDocument()
  expect(screen.queryByText(/벌칙:/)).not.toBeInTheDocument()
  expect(haptic).toHaveBeenCalledWith('success')
  expect(vi.mocked(haptic).mock.calls.filter((c) => c[0] === 'success')).toHaveLength(1)
})

test('동물을 누르면 확인 단계 없이 바로 체크되고 다음 사람 차례가 된다', async () => {
  renderApp()
  await flush()
  pickGame('돌림판')
  const first = screen.getAllByTestId('piece-card')[0]
  fireEvent.click(first)
  expect(screen.queryByText('확인했어요')).not.toBeInTheDocument()
  expect(first).toBeDisabled()
  expect(first).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getByText('2번째 사람 동물 선택')).toBeInTheDocument()
})

test('같은 동물을 연달아 눌러도(더블탭) 한 번만 고른 것으로 친다', async () => {
  renderApp()
  await flush()
  pickGame('돌림판')
  const first = screen.getAllByTestId('piece-card')[0]
  fireEvent.click(first)
  fireEvent.click(first)
  expect(screen.getByText('2번째 사람 동물 선택')).toBeInTheDocument()
})

test('마지막 돌림 중 뒤로가기 → 끝나도 결과로 가지 않고 그만할까요 유지, 계속하기 → 결과', async () => {
  renderApp()
  await flush()
  pickGame('돌림판', 2)
  await drawAll(2)
  fireEvent.click(screen.getByText('게임 시작'))
  await advance(400)
  fireEvent.click(screen.getByRole('button', { name: '돌리기' }))
  await advance(500)
  act(() => backHandler!())
  expect(screen.getByText('게임을 그만할까요?')).toBeInTheDocument()
  await advance(7000 + END_EFFECT_MS + 500)
  expect(screen.getByText('게임을 그만할까요?')).toBeInTheDocument()
  expect(screen.queryByText(/벌칙 확정/)).not.toBeInTheDocument()
  expect(screen.queryByText('두구두구…')).not.toBeInTheDocument()
  fireEvent.click(screen.getByText('계속하기'))
  expect(screen.queryByText('게임을 그만할까요?')).not.toBeInTheDocument()
  await advance(2000)
  expect(screen.getByText(/벌칙 확정/)).toBeInTheDocument()
})

test('마지막 돌림 중 뒤로가기 → 그만하기는 홈으로 가고 결과는 버려진다', async () => {
  renderApp()
  await flush()
  pickGame('돌림판', 2)
  await drawAll(2)
  fireEvent.click(screen.getByText('게임 시작'))
  await advance(400)
  fireEvent.click(screen.getByRole('button', { name: '돌리기' }))
  await advance(500)
  act(() => backHandler!())
  await advance(7000 + END_EFFECT_MS + 500)
  fireEvent.click(screen.getByText('그만하기'))
  await advance(3000)
  expect(screen.getByText('게임 목록')).toBeInTheDocument()
  expect(screen.queryByText(/벌칙 확정/)).not.toBeInTheDocument()
})

test('한 판 더 → 같은 게임 준비 화면, 다른 게임 → 홈', async () => {
  renderApp()
  await flush()
  pickGame('돌림판', 2)
  await drawAll(2)
  fireEvent.click(screen.getByText('게임 시작'))
  await playRoulette(2)
  fireEvent.click(screen.getByText('한 판 더'))
  // 직전 판의 동물이 그대로 채워져 있어 다시 고르지 않고 바로 시작한다
  expect(screen.getByText('지난 판 그대로')).toBeInTheDocument()
  expect(screen.getAllByTestId('piece-card').every((c) => (c as HTMLButtonElement).disabled)).toBe(true)
  fireEvent.click(screen.getByText('게임 시작'))
  await playRoulette(2)
  fireEvent.click(screen.getByText('다른 게임'))
  expect(screen.getByText('게임 목록')).toBeInTheDocument()
})

test('인원수는 2 아래/10 위로 못 간다', async () => {
  renderApp()
  await flush()
  fireEvent.click(screen.getByText('돌림판'))
  for (let i = 0; i < 15; i++) fireEvent.click(screen.getByLabelText('인원 줄이기'))
  expect(screen.getByTestId('player-count')).toHaveTextContent('2명')
  for (let i = 0; i < 15; i++) fireEvent.click(screen.getByLabelText('인원 늘리기'))
  expect(screen.getByTestId('player-count')).toHaveTextContent('10명')
  await drawAll(10)
  expect(screen.queryByText('11번째 사람 동물 선택')).not.toBeInTheDocument()
  expect(screen.getByText('게임 시작')).toBeInTheDocument()
})

test('기본 인원수는 4, 저장값이 있으면 그 값', async () => {
  renderApp()
  await flush()
  fireEvent.click(screen.getByText('돌림판'))
  expect(screen.getByTestId('player-count')).toHaveTextContent('4명')
  cleanup()
  store.set('nugahallae:settings', JSON.stringify({ playerCount: 7 }))
  renderApp()
  await flush()
  fireEvent.click(screen.getByText('돌림판'))
  expect(screen.getByTestId('player-count')).toHaveTextContent('7명')
})

test('고른 인원수는 저장된다', async () => {
  renderApp()
  await flush()
  pickGame('돌림판', 6)
  await drawAll(6)
  fireEvent.click(screen.getByText('게임 시작'))
  await flush()
  expect(JSON.parse(store.get('nugahallae:settings')!)).toEqual({ playerCount: 6 })
})

test('동물을 고르는 중에 인원수를 줄이면 사라진 동물의 선택도 풀린다', async () => {
  renderApp()
  await flush()
  pickGame('돌림판', 3)
  const cards = screen.getAllByTestId('piece-card')
  expect(cards).toHaveLength(3)
  fireEvent.click(cards[2])
  expect(screen.getByText('2번째 사람 동물 선택')).toBeInTheDocument()
  fireEvent.click(screen.getByLabelText('인원 줄이기'))
  expect(screen.getAllByTestId('piece-card')).toHaveLength(2)
  expect(screen.getByText('1번째 사람 동물 선택')).toBeInTheDocument()
  fireEvent.click(screen.getByLabelText('인원 늘리기'))
  expect(screen.getAllByTestId('piece-card')).toHaveLength(3)
})

test('준비 화면에 돌림판 전용 문구는 다른 게임에서 보이지 않는다', async () => {
  renderApp()
  await flush()
  fireEvent.click(screen.getByText('잔 채우기'))
  expect(screen.queryByText(/돌림판 돌리기/)).not.toBeInTheDocument()
  expect(screen.getByText(/차례대로 잔에 물 붓기/)).toBeInTheDocument()
})
