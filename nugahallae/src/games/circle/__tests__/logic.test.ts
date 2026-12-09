import { test, expect } from 'vitest'
import { MAX_RETRY, analyze, failText, pathOf, recordText, scoreOf, sweepDeg, whyText } from '../logic'
import type { Pt } from '../logic'
import { drawPieces } from '../../../domain/pieces'

const piece = drawPieces(2, () => 0.5)

/** 타원 위의 점들. fromDeg에서 toDeg까지 n칸 */
const arc = (cx: number, cy: number, rx: number, ry: number, fromDeg: number, toDeg: number, n = 60): Pt[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = ((fromDeg + ((toDeg - fromDeg) * i) / n) * Math.PI) / 180
    return { x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) }
  })

test('완벽한 원은 100점, 중심과 반지름을 찾는다', () => {
  const r = analyze(arc(160, 150, 80, 80, 0, 360))
  expect(r.ok).toBe(true)
  if (!r.ok) return
  expect(r.score).toBe(100)
  expect(r.cx).toBeCloseTo(160, 0)
  expect(r.cy).toBeCloseTo(150, 0)
  expect(r.r).toBeCloseTo(80, 0)
})

test('찌그러질수록 점수가 낮다', () => {
  const score = (rx: number, ry: number) => {
    const r = analyze(arc(160, 150, rx, ry, 0, 360))
    if (!r.ok) throw new Error(r.reason)
    return r.score
  }
  const round = score(80, 80)
  const oval = score(90, 70)
  const flat = score(110, 50)
  expect(oval).toBeLessThan(round)
  expect(flat).toBeLessThan(oval)
  expect(flat).toBeGreaterThanOrEqual(0)
  // 방향(시계·반시계)과 시작 위치는 상관없다
  const back = analyze([...arc(160, 150, 90, 70, 0, 360)].reverse())
  expect(back.ok && back.score).toBe(oval)
})

test('점수 변환: 들쭉날쭉한 정도 0이면 100점, 0.25 이상이면 0점', () => {
  expect(scoreOf(0)).toBe(100)
  expect(scoreOf(0.05)).toBe(80)
  expect(scoreOf(0.1234)).toBe(50.6)
  expect(scoreOf(0.25)).toBe(0)
  expect(scoreOf(0.9)).toBe(0)
})

test('너무 작으면 다시', () => {
  expect(analyze(arc(160, 150, 30, 30, 0, 360))).toEqual({ ok: false, reason: 'small' })
  expect(analyze(arc(160, 150, 80, 80, 0, 360, 5))).toEqual({ ok: false, reason: 'small' })
  expect(analyze([])).toEqual({ ok: false, reason: 'small' })
  expect(analyze(arc(160, 150, 41, 41, 0, 360)).ok).toBe(true)
})

test('거의 돌지 않았으면 다시', () => {
  expect(analyze(arc(160, 150, 200, 200, 0, 90))).toEqual({ ok: false, reason: 'short' })
  expect(analyze(arc(160, 150, 200, 200, 0, 120))).toEqual({ ok: false, reason: 'short' })
  // 직선
  const line = Array.from({ length: 30 }, (_, i) => ({ x: 20 + i * 10, y: 100 }))
  expect(analyze(line)).toEqual({ ok: false, reason: 'short' })
})

test('반 바퀴 넘게 그리고 끝을 잇지 않으면 다시 그리지 않고 감점으로 확정', () => {
  const full = analyze(arc(160, 150, 80, 80, 0, 360))
  // 320도: 틈이 넓다
  const open = analyze(arc(160, 150, 80, 80, 0, 320))
  expect(open.ok && open.partial).toBe(true)
  expect(open.ok && full.ok && open.score < full.score - 20).toBe(true)
  // 덜 그릴수록 더 낮다. 반원은 0점
  const most = analyze(arc(160, 150, 80, 80, 0, 250))
  expect(most.ok && open.ok && most.score < open.score).toBe(true)
  const half = analyze(arc(160, 150, 80, 80, 0, 180))
  expect(half.ok && half.partial).toBe(true)
  expect(half.ok && half.score).toBe(0)
})

test('시작점과 끝점이 가까우면 감점 없이 통과', () => {
  // 345도: 틈이 좁아 통과
  const closed = analyze(arc(160, 150, 80, 80, 0, 345))
  expect(closed.ok && !closed.partial).toBe(true)
  // 한 바퀴를 조금 넘겨도 통과
  expect(analyze(arc(160, 150, 80, 80, 0, 375)).ok).toBe(true)
})

test('돈 각도는 되돌아간 만큼 빠진다', () => {
  const pts = [...arc(0, 0, 50, 50, 0, 200, 40), ...arc(0, 0, 50, 50, 200, 100, 20)]
  expect(sweepDeg(pts, 0, 0)).toBeCloseTo(100, 6)
  expect(sweepDeg(arc(0, 0, 50, 50, 0, 360), 0, 0)).toBeCloseTo(360, 6)
})

test('문구', () => {
  expect(MAX_RETRY).toBe(2)
  expect(failText('small')).toBe('더 크게 그리기')
  expect(failText('short')).toBe('한 바퀴 다 돌리기')
  expect(failText('open')).toBe('시작한 곳까지 잇기')
  expect(pathOf([{ x: 1, y: 2 }, { x: 3.26, y: 4 }])).toBe('M1.0 2.0L3.3 4.0')
  expect(recordText({ piece: piece[0], score: 87.5 })).toBe('87.5점')
  expect(whyText({ piece: piece[0], score: 0 })).toBe('0.0점으로 가장 낮음')
})
