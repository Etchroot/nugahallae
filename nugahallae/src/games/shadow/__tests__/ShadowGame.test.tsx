import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces } from '../../../domain/pieces'
import { ShadowGame, REVEAL_MS } from '../ShadowGame'
import { MAX_MS, makeQuestionSets } from '../logic'
import { RECORD_END_MS } from '../../shared/timing'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))

const seeded = (seed: number) => {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

const order = drawPieces(2, () => 0.5)
// 사람마다 다른 그림: 컴포넌트와 같은 씨앗으로 미리 뽑는다
const sets = makeQuestionSets(seeded(3), order.length)
const questions = sets[0]
let clock = 0
const now = () => clock

beforeEach(() => {
  vi.useFakeTimers()
  clock = 0
})
afterEach(() => vi.useRealTimers())

/** 시계와 타이머를 함께 보낸다 */
const pass = (ms: number) => {
  clock += ms
  act(() => { vi.advanceTimersByTime(ms) })
}
const mount = (onFinish = vi.fn()) => {
  const view = render(<ShadowGame order={order} onFinish={onFinish} rng={seeded(3)} now={now} />)
  return { onFinish, ...view }
}
const start = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: '시작' }))
}
const tap = (text: string, wait = 500) => {
  pass(wait)
  fireEvent.click(screen.getByRole('button', { name: text }))
}
const playAll = (wrongAt = -1, person = 0) => {
  start()
  sets[person].forEach((q, i) => {
    tap(i === wrongAt ? q.options.find((o) => o !== q.name)! : q.name)
    pass(REVEAL_MS)
  })
}
const next = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: /^(다음 사람|결과 보기)$/ }))
}

test('규칙 띠·차례·시작 버튼이 보이고, 시작 전에는 그림이 보이지 않는다', () => {
  mount()
  expect(screen.getByText('그림자 주인 맞히기 가장 느리면 벌칙')).toBeTruthy()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[0].animalName)
  expect(screen.queryByTestId('picture')).toBeNull()
})

test('시작하면 그림자와 보기 4개가 나오고, 고르면 원래 그림을 잠깐 보여 준 뒤 다음으로 간다', () => {
  mount()
  start()
  const pic = screen.getByTestId('picture')
  expect(pic.textContent).toBe(questions[0].emoji)
  expect(pic.className).toBe('shadow-pic')
  expect(document.querySelectorAll('.rg-choice')).toHaveLength(4)
  tap(questions[0].name)
  expect(screen.getByTestId('picture').className).toContain('shadow-lit')
  expect(screen.getByRole('button', { name: questions[0].name }).className).toContain('shadow-right')
  // 보여 주는 동안의 입력은 무시된다
  fireEvent.click(screen.getByRole('button', { name: questions[0].options.find((o) => o !== questions[0].name)! }))
  pass(REVEAL_MS)
  expect(screen.getByTestId('picture').textContent).toBe(questions[1].emoji)
  expect(screen.getByTestId('picture').className).toBe('shadow-pic')
  expect(screen.getByTestId('progress').textContent).toContain('2 / 6')
})

test('그림자는 css에서 brightness(0)으로 만든다', () => {
  const css = readFileSync(join(__dirname, '..', 'shadow.css'), 'utf8')
  expect(css).toMatch(/\.shadow-pic\s*\{[^}]*filter:\s*brightness\(0\)/)
  expect(css).toMatch(/\.shadow-pic\s*\{[^}]*font-size:\s*120px/)
})

test('기록에는 그림을 보여 주는 시간이 들어가지 않고, 틀리면 2초가 더해진다', () => {
  mount()
  playAll()
  expect(screen.getByText('3.00초')).toBeTruthy()
  expect(screen.getByTestId('done-note').textContent).toBe('')
  next()
  playAll(2, 1)
  expect(screen.getByText('5.00초')).toBeTruthy()
  expect(screen.getByTestId('done-note').textContent).toBe('오답 1번 +2초')
})

test('틀리면 고른 보기와 정답이 함께 표시된다', () => {
  mount()
  start()
  const bad = questions[0].options.find((o) => o !== questions[0].name)!
  tap(bad)
  expect(screen.getByRole('button', { name: bad }).className).toContain('shadow-wrong')
  expect(screen.getByRole('button', { name: questions[0].name }).className).toContain('shadow-right')
  expect(screen.getByTestId('progress').textContent).toContain('오답 +2초')
})

test('가장 오래 걸린 사람이 onFinish로 한 번', () => {
  const { onFinish } = mount()
  playAll(0)
  next()
  playAll(-1, 1)
  next()
  const items = screen.getAllByRole('listitem')
  expect(items[1].className).toContain('rg-lose')
  expect(items[1].textContent).toContain(order[0].animalName)
  expect(screen.getByRole('status').textContent).toContain('5.00초로 가장 느림')
  act(() => { vi.advanceTimersByTime(RECORD_END_MS - 1) })
  expect(onFinish).not.toHaveBeenCalled()
  act(() => { vi.advanceTimersByTime(5000) })
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[0])
})

test('상한 시간이 지나면 저절로 끝난다', () => {
  mount()
  start()
  pass(MAX_MS)
  expect(screen.getByText('30.00초')).toBeTruthy()
  expect(screen.getByText('시간 종료')).toBeTruthy()
})

test('그림을 보여 주는 중에 언마운트해도 타이머가 남지 않고 onFinish도 없다', () => {
  const { onFinish, unmount } = mount()
  start()
  tap(questions[0].name)
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  act(() => { vi.advanceTimersByTime(60000) })
  expect(onFinish).not.toHaveBeenCalled()
})

test('다음 사람에게는 다른 그림이 나온다', () => {
  mount()
  playAll()
  next()
  start()
  expect(screen.getByTestId('picture').textContent).toBe(sets[1][0].emoji)
  const first = new Set(sets[0].map((q) => q.name))
  expect(sets[1].some((q) => first.has(q.name))).toBe(false)
})
