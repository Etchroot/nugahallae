import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { drawPieces, pieceLabel } from '../../../domain/pieces'
import { TraceGame } from '../TraceGame'
import { makePath, totalLength, distToPath, ROAD_W, W, H } from '../logic'
import { RECORD_END_MS } from '../../shared/timing'
import { haptic } from '../../../platform/sdk'

vi.mock('../../../platform/sdk', () => ({ haptic: vi.fn(async () => {}) }))

function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

const order = drawPieces(3, () => 0.5)
const path = makePath(seeded(11))
const total = totalLength(path)
let clock = 0
const now = () => clock

beforeEach(() => {
  vi.useFakeTimers()
  vi.mocked(haptic).mockClear()
  clock = 0
})
afterEach(() => vi.useRealTimers())

const advance = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })

/** rng: 첫 호출들은 길 생성(같은 시드), 이후 정산용으로도 같은 수열을 계속 쓴다 */
const mount = (onFinish = vi.fn(), people = order) => {
  render(<TraceGame order={people} onFinish={onFinish} rng={seeded(11)} now={now} />)
  return onFinish
}
const area = () => screen.getByTestId('trace-area')
const ev = (type: 'pointerDown' | 'pointerMove' | 'pointerUp', x: number, y: number, pointerId = 1) => {
  const fire = fireEvent[type]
  fire(area(), { clientX: x, clientY: y, pointerId })
}
/** 지정한 점에서 클릭이 아닌 포인터 시퀀스 헬퍼 */
const startAt = (x = path[0].x, y = path[0].y) => {
  clock += 500
  ev('pointerDown', x, y)
}
const trace = (upTo: number) => {
  // 꺾임점 upTo까지 중심선을 따라 이동
  for (let i = 1; i <= upTo; i++) {
    const a = path[i - 1]
    const b = path[i]
    for (let k = 1; k <= 4; k++) {
      clock += 20
      ev('pointerMove', a.x + ((b.x - a.x) * k) / 4, a.y + ((b.y - a.y) * k) / 4)
    }
  }
}
const next = () => {
  clock += 500
  fireEvent.click(screen.getByRole('button', { name: /^(다음 사람|결과 보기)$/ }))
}
/** 첫 꺾임점까지만 가서 손 떼기 */
const failByRelease = (upTo: number) => {
  startAt()
  trace(upTo)
  ev('pointerUp', path[upTo].x, path[upTo].y)
}
const pctAt = (i: number) => {
  const sub = path.slice(0, i + 1)
  return Math.floor((totalLength(sub) / total) * 100)
}

test('규칙 띠·차례·시작 안내가 보인다', () => {
  mount()
  expect(screen.getByText('벽에 닿으면 끝 가장 짧게 가면 벌칙 모두 완주면 가장 느린 사람')).toBeTruthy()
  expect(screen.getByTestId('turn-label').textContent).toContain(`${order[0].colorName} ${order[0].animalName} 차례`)
  expect(screen.getByText('시작 원에서 손가락으로 따라가기')).toBeTruthy()
})

test('시작 원 밖에서 누르면 시작되지 않는다', () => {
  mount()
  startAt(path[0].x + 100, path[0].y + 100)
  trace(2)
  expect(screen.queryByRole('button', { name: /^(다음 사람|결과 보기)$/ })).toBeNull()
  // 아직 시작 전이라 손을 떼도 기록은 없다
  ev('pointerUp', 0, 0)
  expect(screen.queryByRole('button', { name: /^(다음 사람|결과 보기)$/ })).toBeNull()
})

test('길을 따라가다 벽을 벗어나면 그 진행률로 기록, 햅틱 tap 1회', () => {
  mount()
  startAt()
  trace(3)
  ev('pointerMove', 0, path[3].y + 150)
  // 벽을 넘어가는 길에서도 벽 직전까지의 진행은 인정된다(꺾임점 3 직후 몇 %)
  const pct = Number(screen.getByText(/^\d+%$/).textContent!.replace('%', ''))
  expect(pct).toBeGreaterThanOrEqual(pctAt(3))
  expect(pct).toBeLessThan(100)
  expect(haptic).toHaveBeenCalledTimes(1)
  expect(haptic).toHaveBeenCalledWith('tap')
  // 이후 움직임·손 떼기는 무시
  ev('pointerMove', path[4].x, path[4].y)
  ev('pointerUp', path[4].x, path[4].y)
  expect(haptic).toHaveBeenCalledTimes(1)
  expect(screen.getByRole('button', { name: '다음 사람' })).toBeTruthy()
  expect(screen.getByLabelText('실패 지점')).toBeTruthy()
})

test('다른 손가락(pointerId)의 이동·떼기는 진행 중인 시도에 영향이 없다', () => {
  mount()
  startAt()
  trace(2)
  ev('pointerMove', 0, 0, 2)
  ev('pointerUp', path[2].x, path[2].y, 2)
  expect(screen.queryByRole('button', { name: '다음 사람' })).toBeNull()
  expect(haptic).not.toHaveBeenCalled()
  ev('pointerUp', path[2].x, path[2].y, 1)
  expect(screen.getByRole('button', { name: '다음 사람' })).toBeTruthy()
})

test('시작 원 안이어도 길 밖(중심에서 30px 옆)을 누르면 시작되지 않는다', () => {
  mount()
  const dx = path[1].x - path[0].x
  const dy = path[1].y - path[0].y
  const len = Math.hypot(dx, dy)
  // 진행 방향에 수직으로 30px
  const x = path[0].x + (-dy / len) * 30
  const y = path[0].y + (dx / len) * 30
  expect(Math.hypot(x - path[0].x, y - path[0].y)).toBeCloseTo(30, 5)
  startAt(x, y)
  expect(screen.queryByRole('button', { name: /^(다음 사람|결과 보기)$/ })).toBeNull()
  expect(haptic).not.toHaveBeenCalled()
  // 아직 시작 전이므로 이어서 시작 원 중심을 누르면 정상 시작
  startAt()
  ev('pointerUp', path[0].x, path[0].y)
  expect(screen.getByRole('button', { name: '다음 사람' })).toBeTruthy()
})

test('빠르게 벽 너머 먼 길로 건너뛰면 진행 없이 실패한다', () => {
  mount()
  startAt()
  const far = path[8]
  expect(distToPath(far, path.slice(0, 3))).toBeGreaterThan(ROAD_W / 2)
  ev('pointerMove', far.x, far.y)
  expect(screen.getByRole('button', { name: '다음 사람' })).toBeTruthy()
  const pct = Number(screen.getByText(/^\d+%$/).textContent!.replace('%', ''))
  expect(pct).toBeLessThan(pctAt(8))
  expect(screen.getByLabelText('실패 지점')).toBeTruthy()
})

test('손을 떼면 실패', () => {
  mount()
  failByRelease(2)
  expect(screen.getByText(`${pctAt(2)}%`)).toBeTruthy()
  expect(screen.getByRole('button', { name: '다음 사람' })).toBeTruthy()
})

test('도착선에 닿으면 완주 시간이 기록된다', () => {
  mount()
  startAt()
  trace(path.length - 1)
  expect(screen.getByText(/^완주 \d+\.\d\d초$/)).toBeTruthy()
  expect(haptic).not.toHaveBeenCalled()
})

test('모두 끝나면 순위, 가장 짧게 간 사람이 벌칙 → onFinish 1회', () => {
  const onFinish = mount()
  failByRelease(5)
  next()
  expect(screen.getByTestId('turn-label').textContent).toContain(`${order[1].colorName} ${order[1].animalName} 차례`)
  failByRelease(2)
  next()
  failByRelease(7)
  vi.mocked(haptic).mockClear()
  next() // 결과 보기
  const items = screen.getAllByRole('listitem')
  expect(items[2].textContent).toContain(pieceLabel(order[1]))
  expect(items[2].className).toContain('rg-lose')
  expect(screen.getByText(`${pieceLabel(order[1])} ${pctAt(2)}%에서 멈춤`)).toBeTruthy()
  expect(haptic).toHaveBeenCalledTimes(1)
  expect(haptic).toHaveBeenCalledWith('error')
  advance(RECORD_END_MS - 1)
  expect(onFinish).not.toHaveBeenCalled()
  advance(1)
  advance(5000)
  expect(onFinish).toHaveBeenCalledTimes(1)
  expect(onFinish).toHaveBeenCalledWith(order[1])
})

test('모두 완주하면 가장 느린 사람이 꼴찌', () => {
  const onFinish = mount(vi.fn(), drawPieces(2, () => 0.5))
  startAt()
  trace(path.length - 1)
  next()
  startAt()
  // 느리게(각 이동 사이 시간을 더 줌)
  clock += 3000
  trace(path.length - 1)
  next()
  expect(screen.getByText(/가장 느림$/)).toBeTruthy()
  advance(RECORD_END_MS)
  expect(onFinish).toHaveBeenCalledWith(drawPieces(2, () => 0.5)[1])
})

test('실패 직후(100ms 안) 다음 사람 연타는 건너뛰지 않는다', () => {
  mount()
  failByRelease(2)
  clock += 100
  fireEvent.click(screen.getByRole('button', { name: '다음 사람' }))
  expect(screen.getByTestId('turn-label').textContent).toContain(`${order[0].colorName} ${order[0].animalName} 차례`)
  clock += 400
  fireEvent.click(screen.getByRole('button', { name: '다음 사람' }))
  expect(screen.getByTestId('turn-label').textContent).toContain(`${order[1].colorName} ${order[1].animalName} 차례`)
})

test('진행 중·연출 중 언마운트 → onFinish 미호출', () => {
  const onFinish = vi.fn()
  const two = drawPieces(2, () => 0.5)
  const { unmount } = render(<TraceGame order={two} onFinish={onFinish} rng={seeded(11)} now={now} />)
  startAt()
  trace(2)
  ev('pointerUp', path[2].x, path[2].y)
  next()
  startAt()
  trace(1)
  ev('pointerUp', path[1].x, path[1].y)
  next()
  advance(RECORD_END_MS - 1)
  unmount()
  advance(5000)
  expect(onFinish).not.toHaveBeenCalled()
})

/** 화면 좌표 변환을 흉내: 320x400 박스에 viewBox W x H가 meet로 들어간 경우(좌우 여백) */
function letterbox() {
  const boxW = 320
  const boxH = 400
  const left = 10
  const top = 20
  const k = Math.min(boxW / W, boxH / H)
  const ox = left + (boxW - W * k) / 2
  const oy = top + (boxH - H * k) / 2
  const toScreen = (p: { x: number; y: number }) => ({ x: ox + p.x * k, y: oy + p.y * k })
  const rect = { left, top, width: boxW, height: boxH, right: left + boxW, bottom: top + boxH, x: left, y: top, toJSON() {} }
  return { toScreen, rect, k, ox, oy }
}
const along = (toScreen: (p: { x: number; y: number }) => { x: number; y: number }) => {
  const s0 = toScreen(path[0])
  clock += 500
  ev('pointerDown', s0.x, s0.y)
  for (let i = 1; i <= 3; i++) {
    const a = path[i - 1]
    const b = path[i]
    for (let k = 1; k <= 4; k++) {
      clock += 20
      const q = toScreen({ x: a.x + ((b.x - a.x) * k) / 4, y: a.y + ((b.y - a.y) * k) / 4 })
      ev('pointerMove', q.x, q.y)
    }
  }
  const e = toScreen(path[3])
  ev('pointerUp', e.x, e.y)
}

test('getScreenCTM이 있으면 레터박스에서도 중심선 터치가 논리 중심선에 대응한다', () => {
  mount()
  const lb = letterbox()
  const svg = area() as unknown as SVGSVGElement
  svg.getBoundingClientRect = () => lb.rect as DOMRect
  svg.getScreenCTM = () =>
    ({
      inverse: () => ({
        a: 1 / lb.k, b: 0, c: 0, d: 1 / lb.k, e: -lb.ox / lb.k, f: -lb.oy / lb.k,
      }),
    }) as unknown as DOMMatrix
  along(lb.toScreen)
  expect(screen.getByText(`${pctAt(3)}%`)).toBeTruthy()
})

test('getScreenCTM이 없어도 박스 비율이 달라도(meet 레터박스) 같은 결과', () => {
  mount()
  const lb = letterbox()
  const svg = area() as unknown as SVGSVGElement
  svg.getBoundingClientRect = () => lb.rect as DOMRect
  along(lb.toScreen)
  expect(screen.getByText(`${pctAt(3)}%`)).toBeTruthy()
})

test('SVG 박스 비율은 W/H 상수에서 온다', () => {
  mount()
  expect((area() as unknown as SVGSVGElement).style.aspectRatio.replace(/\s/g, '')).toBe(`${W}/${H}`)
})
