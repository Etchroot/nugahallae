import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { SwipeGame } from '../SwipeGame'
import { RECORD_END_MS } from '../../shared/timing'
import { MAX_MS, QUESTIONS, RED_COUNT, expectedDir, makeQuestionSets, makeQuestions, opposite } from '../logic'
import type { Dir } from '../logic'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))
vi.mock('../../../platform/sound', () => ({ playSfx: vi.fn() }))

const order = drawPieces(3, () => 0.5)
const questions = makeQuestions(() => 0.5)
let clock = 0
const now = () => clock

beforeEach(() => {
  vi.useFakeTimers()
  clock = 0
})
afterEach(() => vi.useRealTimers())

const mount = (onFinish = vi.fn(), people = order) => {
  render(<SwipeGame order={people} onFinish={onFinish} rng={() => 0.5} now={now} />)
  return onFinish
}
const start = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: '시작' }))
}
const VEC: Record<Dir, [number, number]> = { up: [0, -60], down: [0, 60], left: [-60, 0], right: [60, 0] }
const swipe = (dir: Dir, scale = 1) => {
  const pad = screen.getByTestId('swipe-pad')
  const [dx, dy] = VEC[dir]
  fireEvent.pointerDown(pad, { clientX: 150, clientY: 200, pointerId: 1 })
  fireEvent.pointerUp(pad, { clientX: 150 + dx * scale, clientY: 200 + dy * scale, pointerId: 1 })
}
const KEY: Record<Dir, string> = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' }
/** 한 사람이 12문제를 푼다. wrong개는 일부러 틀린다 */
const playRound = (ms: number, wrong = 0) => {
  start()
  questions.forEach((q, i) => {
    if (i === QUESTIONS - 1) clock += ms
    const right = expectedDir(q)
    swipe(i < wrong ? opposite(right) : right)
  })
}
const next = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: /^(다음 사람|결과 보기)$/ }))
}

test('규칙 띠·차례·시작 버튼이 보이고 시작 전에는 화살표가 없다', () => {
  mount()
  expect(screen.getByText('파랑은 그대로, 빨강은 반대로 가장 느리면 벌칙')).toBeTruthy()
  expect(screen.getByTestId('turn-label').textContent).toContain(order[0].animalName)
  expect(screen.queryByTestId('swipe-arrow')).toBeNull()
})

test('맞게 밀면 다음 문제로, 30px 미만은 무시', () => {
  mount()
  start()
  expect(screen.getByText('1 / 12')).toBeTruthy()
  const arrow = screen.getByTestId('swipe-arrow')
  expect(arrow.getAttribute('data-dir')).toBe(questions[0].dir)
  swipe(expectedDir(questions[0]), 0.4) // 24px
  expect(screen.getByText('1 / 12')).toBeTruthy()
  swipe(expectedDir(questions[0]))
  expect(screen.getByText('2 / 12')).toBeTruthy()
  expect(screen.queryByText('오답 +1초')).toBeNull()
})

test('틀리면 +1초 표시 후 다음 문제로 넘어간다', () => {
  mount()
  start()
  swipe(opposite(expectedDir(questions[0])))
  expect(screen.getByText('오답 +1초')).toBeTruthy()
  expect(screen.getByText('2 / 12')).toBeTruthy()
  act(() => {
    vi.advanceTimersByTime(800)
  })
  expect(screen.queryByText('오답 +1초')).toBeNull()
})

test('방향키로도 답할 수 있다', () => {
  mount()
  start()
  fireEvent.keyDown(window, { key: KEY[expectedDir(questions[0])] })
  expect(screen.getByText('2 / 12')).toBeTruthy()
})

test('기록 = 걸린 시간 + 틀린 수 × 1초', () => {
  mount()
  playRound(7250, 2)
  expect(screen.getByText('9.25초')).toBeTruthy()
  expect(screen.getByText('실수 2번 포함')).toBeTruthy()
})

test('30초가 지나면 시간 초과로 끝난다', () => {
  mount()
  start()
  swipe(expectedDir(questions[0]))
  act(() => {
    clock += MAX_MS
    vi.advanceTimersByTime(MAX_MS)
  })
  expect(screen.getByText('41.00초')).toBeTruthy()
  expect(screen.getByText('시간 초과')).toBeTruthy()
  expect(screen.getByRole('button', { name: '다음 사람' })).toBeTruthy()
})

test('끝까지 진행하면 가장 오래 걸린 사람으로 onFinish 1회', () => {
  const onFinish = mount()
  playRound(6000)
  next()
  playRound(5000)
  next()
  playRound(5500, 1) // 6.5초
  expect(screen.queryByRole('button', { name: '다음 사람' })).toBeNull()
  next()
  // 순위 화면의 규칙 띠도 진행 중 화면과 같은 두 줄
  expect(document.querySelector('.rg-bar')?.textContent).toBe('파랑은 그대로, 빨강은 반대로\n가장 느리면 벌칙')
  const items = screen.getAllByRole('listitem')
  expect(items[2].textContent).toContain(pieceLabel(order[2]))
  expect(screen.getByRole('status').textContent).toBe(`${pieceLabel(order[2])}\n6.50초로 가장 느림`)
  act(() => {
    vi.advanceTimersByTime(RECORD_END_MS - 1)
  })
  expect(onFinish).not.toHaveBeenCalled()
  act(() => {
    vi.advanceTimersByTime(40000)
  })
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[2])
})

test('진행 중 언마운트하면 타이머가 남지 않는다', () => {
  const onFinish = vi.fn()
  const { unmount } = render(<SwipeGame order={order} onFinish={onFinish} rng={() => 0.5} now={now} />)
  start()
  swipe(opposite(expectedDir(questions[0])))
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  expect(onFinish).not.toHaveBeenCalled()
})

test('사람마다 다른 문제가 나오고 빨강 4개는 같다', () => {
  const seeded = () => {
    let s = 5
    return () => {
      s = (s * 1664525 + 1013904223) % 4294967296
      return s / 4294967296
    }
  }
  const sets = makeQuestionSets(seeded(), 2)
  expect(sets[1]).not.toEqual(sets[0])
  for (const set of sets) expect(set.filter((q) => q.red)).toHaveLength(RED_COUNT)
  render(<SwipeGame order={order} onFinish={vi.fn()} rng={seeded()} now={now} />)
  const shown = () => {
    const seen: string[] = []
    for (let i = 0; i < QUESTIONS; i++) {
      const arrow = screen.getByTestId('swipe-arrow')
      seen.push(`${arrow.getAttribute('data-dir')}${arrow.getAttribute('data-red')}`)
      if (i < QUESTIONS - 1) swipe('up')
    }
    swipe('up')
    return seen
  }
  const code = (set: typeof sets[number]) => set.map((q) => `${q.dir}${q.red ? '1' : '0'}`)
  start()
  expect(shown()).toEqual(code(sets[0]))
  next()
  start()
  expect(shown()).toEqual(code(sets[1]))
})
