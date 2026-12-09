import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { Clap369Game } from '../Clap369Game'
import { SWITCH_IGNORE_MS, clapCount, limitMs } from '../logic'
import { END_EFFECT_MS } from '../../shared/timing'
import { getResultDetail } from '../../shared/resultDetail'
import { haptic } from '../../../platform/sdk'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))

const order = drawPieces(3, () => 0.5)

beforeEach(() => {
  vi.useFakeTimers()
  vi.mocked(haptic).mockClear()
})
afterEach(() => vi.useRealTimers())

const advance = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })
const ready = () => screen.getByRole('button', { name: '준비 완료' })
const skip = () => screen.getByRole('button', { name: '숫자 넘기기' })
const clap = () => screen.getByRole('button', { name: '짝' })
const num = () => Number(document.querySelector('.c3-num')!.textContent)
const turn = () => screen.getByTestId('turn-label').textContent
const dots = () => screen.getByTestId('c3-claps').children.length
/** 준비 버튼은 첫 숫자에서만 누른다 */
const begin = () => fireEvent.pointerDown(ready())
/** 지금 숫자(n)를 올바르게 통과시킨다. 넘어온 직후의 입력 무시 시간은 먼저 흘려보낸다 */
const passTurn = (n: number) => {
  advance(SWITCH_IGNORE_MS)
  expect(num()).toBe(n)
  const k = clapCount(n)
  if (k === 0) fireEvent.pointerDown(skip())
  else for (let i = 0; i < k; i++) fireEvent.pointerDown(clap())
}
/** 1부터 n-1까지 통과시켜 n이 보이게 한다 */
const goTo = (n: number) => {
  begin()
  for (let i = 1; i < n; i++) passTurn(i)
  advance(SWITCH_IGNORE_MS)
}

test('규칙 띠와 준비 화면: 색 칩 차례 표시와 준비 버튼', () => {
  render(<Clap369Game order={order} onFinish={() => {}} />)
  expect(screen.getByText('3·6·9 개수만큼 짝 틀리거나 늦으면 벌칙')).toBeTruthy()
  expect(turn()).toContain(`${order[0].animalName}부터 시작`)
  expect(document.querySelector('.rg-turn-chip')).toBeTruthy()
  expect(ready()).toBeTruthy()
})

test('준비를 누르면 숫자 1과 두 버튼이 함께 보인다', () => {
  render(<Clap369Game order={order} onFinish={() => {}} />)
  begin()
  expect(num()).toBe(1)
  expect(skip()).toBeTruthy()
  expect(clap()).toBeTruthy()
  expect(turn()).toContain(order[0].animalName)
})

test('짝 필요 여부를 DOM으로 힌트하지 않는다(1과 3에서 버튼·점 마크업 동일)', () => {
  render(<Clap369Game order={order} onFinish={() => {}} />)
  begin()
  const a = skip().outerHTML + clap().outerHTML + screen.getByTestId('c3-claps').outerHTML
  passTurn(1)
  passTurn(2)
  expect(num()).toBe(3)
  expect(skip().outerHTML + clap().outerHTML + screen.getByTestId('c3-claps').outerHTML).toBe(a)
})

test('맞히면 준비 화면 없이 바로 다음 숫자·다음 사람, haptic tap 1회', () => {
  render(<Clap369Game order={order} onFinish={() => {}} />)
  begin()
  fireEvent.pointerDown(skip())
  expect(haptic).toHaveBeenCalledTimes(1)
  expect(haptic).toHaveBeenCalledWith('tap')
  expect(screen.queryByRole('button', { name: '준비 완료' })).toBeNull()
  expect(num()).toBe(2)
  expect(turn()).toContain(order[1].animalName)
})

test('넘어온 직후 150ms 동안의 연타는 다음 숫자에 들어가지 않는다', () => {
  const onFinish = vi.fn()
  render(<Clap369Game order={order} onFinish={onFinish} />)
  begin()
  fireEvent.pointerDown(skip())
  fireEvent.pointerDown(skip())
  fireEvent.pointerDown(clap())
  expect(num()).toBe(2)
  expect(haptic).toHaveBeenCalledTimes(1)
  expect(screen.queryByRole('status')).toBeNull()
  advance(SWITCH_IGNORE_MS)
  fireEvent.pointerDown(skip())
  expect(num()).toBe(3)
})

test('다음 숫자의 제한 시간은 넘어온 순간부터 새로 흐른다', () => {
  const onFinish = vi.fn()
  render(<Clap369Game order={order} onFinish={onFinish} />)
  begin()
  advance(1000)
  fireEvent.pointerDown(skip())
  advance(limitMs(2) - 1)
  expect(screen.queryByRole('status')).toBeNull()
  advance(1)
  expect(screen.getByRole('status').textContent).toBe(`${pieceLabel(order[1])}\n시간 초과`)
})

test('짝이 아닌 숫자에서 짝을 누르면 벌칙: error 1회, onFinish 1회, 이유가 맞게 나온다', () => {
  const onFinish = vi.fn()
  render(<Clap369Game order={order} onFinish={onFinish} />)
  begin()
  fireEvent.pointerDown(clap())
  expect(haptic).toHaveBeenCalledTimes(1)
  expect(haptic).toHaveBeenCalledWith('error')
  expect(screen.getByRole('status').textContent).toBe(`${pieceLabel(order[0])}\n짝이 아닌 숫자`)
  expect(getResultDetail().reason).toBe('짝이 아닌 숫자')
  advance(END_EFFECT_MS - 1)
  expect(onFinish).not.toHaveBeenCalled()
  advance(1)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[0])
  fireEvent.pointerDown(clap())
  fireEvent.pointerDown(skip())
  advance(10000)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(haptic).toHaveBeenCalledTimes(1)
})

test('제한 시간 초과 시 벌칙, 이유는 시간 초과', () => {
  const onFinish = vi.fn()
  render(<Clap369Game order={order} onFinish={onFinish} />)
  begin()
  advance(limitMs(1) - 1)
  expect(onFinish).not.toHaveBeenCalled()
  advance(1)
  expect(haptic).toHaveBeenCalledWith('error')
  expect(screen.getByRole('status').textContent).toBe(`${pieceLabel(order[0])}\n시간 초과`)
  advance(END_EFFECT_MS)
  expect(onFinish).toHaveBeenCalledWith(order[0])
  expect(onFinish).toHaveBeenCalledTimes(1)
})

test('숫자 3: 짝 한 번이면 통과, 넘기기는 벌칙(넘기면 안 되는 숫자)', () => {
  const onFinish = vi.fn()
  const { unmount } = render(<Clap369Game order={order} onFinish={onFinish} />)
  goTo(3)
  expect(num()).toBe(3)
  fireEvent.pointerDown(clap())
  expect(num()).toBe(4)
  expect(turn()).toContain(order[0].animalName)
  unmount()

  const f2 = vi.fn()
  render(<Clap369Game order={order} onFinish={f2} />)
  goTo(3)
  fireEvent.pointerDown(skip())
  expect(screen.getByRole('status').textContent).toBe(`${pieceLabel(order[2])}\n넘기면 안 되는 숫자`)
  advance(END_EFFECT_MS)
  expect(f2).toHaveBeenCalledWith(order[2])
})

test('숫자 33: 짝 두 번 통과, 한 번 치면 점 하나가 보인다(탭마다 햅틱 없음)', () => {
  render(<Clap369Game order={order} onFinish={() => {}} />)
  goTo(33)
  vi.mocked(haptic).mockClear()
  expect(num()).toBe(33)
  expect(dots()).toBe(0)
  fireEvent.pointerDown(clap())
  expect(haptic).not.toHaveBeenCalled()
  expect(num()).toBe(33)
  expect(dots()).toBe(1)
  fireEvent.pointerDown(clap())
  expect(haptic).toHaveBeenCalledTimes(1)
  expect(num()).toBe(34)
  expect(dots()).toBe(0)
})

test('숫자 33에서 짝이 한 번 모자라면 시간 초과로 벌칙', () => {
  const onFinish = vi.fn()
  render(<Clap369Game order={order} onFinish={onFinish} />)
  goTo(33)
  fireEvent.pointerDown(clap())
  advance(limitMs(33))
  advance(END_EFFECT_MS)
  expect(onFinish).toHaveBeenCalledTimes(1)
})

test('99를 통과하면 1로 돌아간다', () => {
  render(<Clap369Game order={order} onFinish={() => {}} />)
  begin()
  for (let n = 1; n <= 99; n++) passTurn(n)
  expect(num()).toBe(1)
})

test('백그라운드로 가면 그 시도는 무효: 같은 사람 준비 화면 + 다시 하기', () => {
  const onFinish = vi.fn()
  render(<Clap369Game order={order} onFinish={onFinish} />)
  begin()
  passTurn(1)
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' })
  act(() => { document.dispatchEvent(new Event('visibilitychange')) })
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' })
  expect(turn()).toContain(`${order[1].animalName} 차례`)
  expect(screen.getByText('다시 하기')).toBeTruthy()
  advance(20000)
  expect(onFinish).not.toHaveBeenCalled()
  begin()
  expect(num()).toBe(2)
})

test('키보드 Enter: 한 번 누르면 짝 1회만 센다(keydown은 막지 않는다)', () => {
  render(<Clap369Game order={order} onFinish={() => {}} />)
  goTo(33)
  const b = clap()
  expect(fireEvent.keyDown(b, { key: 'Enter' })).toBe(true)
  fireEvent.click(b, { detail: 0 })
  expect(num()).toBe(33)
  fireEvent.keyDown(b, { key: 'Enter' })
  fireEvent.click(b, { detail: 0 })
  expect(num()).toBe(34)
})

test('키보드 Space: keydown/keyup/click 한 번이 짝 1회로 센다', () => {
  render(<Clap369Game order={order} onFinish={() => {}} />)
  goTo(33)
  const b = clap()
  const press = () => {
    expect(fireEvent.keyDown(b, { key: ' ' })).toBe(true)
    fireEvent.keyUp(b, { key: ' ' })
    fireEvent.click(b, { detail: 0 })
  }
  press()
  expect(num()).toBe(33)
  press()
  expect(num()).toBe(34)
})

test('포인터 탭의 click(detail>=1)은 중복으로 세지 않는다', () => {
  render(<Clap369Game order={order} onFinish={() => {}} />)
  goTo(33)
  fireEvent.pointerDown(clap())
  fireEvent.click(clap(), { detail: 1 })
  expect(num()).toBe(33)
  fireEvent.pointerDown(clap())
  expect(num()).toBe(34)
})

test('now 주입: 마감 1ms 전 탭은 통과, 마감 시각 탭은 벌칙', () => {
  let t = 1000
  const mk = (onFinish: () => void) =>
    render(<Clap369Game order={order} onFinish={onFinish} now={() => t} />)
  const first = mk(() => {})
  begin()
  t = 1000 + limitMs(1) - 1
  fireEvent.pointerDown(skip())
  expect(turn()).toContain(order[1].animalName)
  first.unmount()

  t = 5000
  const onFinish = vi.fn()
  mk(onFinish)
  begin()
  t = 5000 + limitMs(1)
  fireEvent.pointerDown(skip())
  expect(screen.getByRole('status').textContent).toBe(`${pieceLabel(order[0])}\n시간 초과`)
  expect(haptic).toHaveBeenLastCalledWith('error')
  advance(END_EFFECT_MS)
  expect(onFinish).toHaveBeenCalledTimes(1)
})

test('움직임 줄이기에서도 시간 막대가 계단식으로 줄어든다(css)', () => {
  const css = readFileSync(join(__dirname, '..', 'clap369.css'), 'utf8')
  const rm = css.slice(css.indexOf('prefers-reduced-motion'))
  expect(rm).toMatch(/steps\(/)
  expect(rm).not.toMatch(/animation:\s*none/)
})

test('벌칙 연출 중 언마운트하면 onFinish 미호출', () => {
  const onFinish = vi.fn()
  const { unmount } = render(<Clap369Game order={order} onFinish={onFinish} />)
  begin()
  fireEvent.pointerDown(clap())
  unmount()
  advance(10000)
  expect(onFinish).not.toHaveBeenCalled()
})

test('진행 중 언마운트하면 제한 시간 타이머가 정리된다', () => {
  const onFinish = vi.fn()
  const { unmount } = render(<Clap369Game order={order} onFinish={onFinish} />)
  begin()
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  advance(10000)
  expect(onFinish).not.toHaveBeenCalled()
  expect(haptic).not.toHaveBeenCalled()
})
