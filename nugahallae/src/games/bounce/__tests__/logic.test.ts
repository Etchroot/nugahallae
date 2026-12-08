import { test, expect } from 'vitest'
import {
  BOARD_H,
  BOARD_W,
  PROBLEM_COUNT,
  answerOf,
  landingX,
  makeProblems,
  pathPoints,
  pointAt,
  recordText,
  scoreOf,
  slotOf,
  whyText,
} from '../logic'
import { drawPieces } from '../../../domain/pieces'
import { settleWorst } from '../../shared/settle'

function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

test('벽에 닿지 않으면 곧게 내려온다', () => {
  expect(landingX({ x0: 1, slope: 0.5 }, 5, 4)).toBeCloseTo(3, 10)
  expect(landingX({ x0: 2.5, slope: 0 })).toBeCloseTo(2.5, 10)
})

test('펼치기 방식으로 벽 반사를 계산한다', () => {
  // 오른쪽 벽에 한 번: 4 + 3 = 7 → 10 - 7 = 3
  expect(landingX({ x0: 4, slope: 3 / 5 })).toBeCloseTo(3, 10)
  // 왼쪽 벽에 한 번: 1 - 3 = -2 → 2
  expect(landingX({ x0: 1, slope: -3 / 5 })).toBeCloseTo(2, 10)
  // 오른쪽, 왼쪽 두 번: 2.5 + 9 = 11.5 → 1.5
  expect(landingX({ x0: 2.5, slope: 9 / 5 })).toBeCloseTo(1.5, 10)
})

test('꺾은선의 끝점이 펼치기 계산과 같다', () => {
  const rng = seeded(3)
  for (let i = 0; i < 200; i++) {
    const p = { x0: rng() * BOARD_W, slope: (rng() - 0.5) * 6 }
    const pts = pathPoints(p)
    const end = pts[pts.length - 1]
    expect(end.y).toBeCloseTo(BOARD_H, 10)
    expect(end.x).toBeCloseTo(landingX(p), 8)
    for (const q of pts) {
      expect(q.x).toBeGreaterThanOrEqual(-1e-9)
      expect(q.x).toBeLessThanOrEqual(BOARD_W + 1e-9)
    }
    // 가운데 점들은 모두 벽 위
    for (const q of pts.slice(1, -1)) expect([0, BOARD_W]).toContain(q.x)
  }
})

test('꺾은선 위의 위치: 처음, 끝, 가운데', () => {
  const pts = [
    { x: 0, y: 0 },
    { x: 3, y: 4 },
    { x: 3, y: 9 },
  ]
  expect(pointAt(pts, 0)).toEqual({ x: 0, y: 0 })
  expect(pointAt(pts, 1)).toEqual({ x: 3, y: 9 })
  expect(pointAt(pts, 0.25).x).toBeCloseTo(1.5, 10)
  expect(pointAt(pts, 0.75)).toEqual({ x: 3, y: 6.5 })
  expect(pointAt(pts, 5)).toEqual({ x: 3, y: 9 })
})

test('칸 번호', () => {
  expect(slotOf(0.3)).toBe(0)
  expect(slotOf(4.9)).toBe(4)
  expect(slotOf(5)).toBe(4)
})

test('문제는 5개, 칸 경계 근처에 떨어지지 않고 뒤로 갈수록 멀리 간다', () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const ps = makeProblems(seeded(seed))
    expect(ps).toHaveLength(PROBLEM_COUNT)
    for (const p of ps) {
      const x = landingX(p)
      const frac = x - Math.floor(x)
      expect(frac).toBeGreaterThanOrEqual(0.2 - 1e-9)
      expect(frac).toBeLessThanOrEqual(0.8 + 1e-9)
      expect(answerOf(p)).toBe(Math.floor(x))
    }
    expect(Math.abs(ps[4].slope)).toBeGreaterThan(Math.abs(ps[0].slope) - 3 / BOARD_H)
  }
  expect(makeProblems(seeded(9))).toEqual(makeProblems(seeded(9)))
  // rng가 한 값만 내도 끝난다
  expect(makeProblems(() => 0.5)).toHaveLength(PROBLEM_COUNT)
})

test('점수: 정답 수가 먼저, 같으면 오래 걸린 쪽이 나쁘다', () => {
  expect(scoreOf(3, 12340)).toBeCloseTo(3000 - 12.3, 10)
  expect(scoreOf(2, 1000)).toBeLessThan(scoreOf(3, 30000))
  expect(scoreOf(3, 20000)).toBeLessThan(scoreOf(3, 10000))
  const [a, b, c] = drawPieces(3, () => 0.5)
  const rows = [
    { piece: a, correct: 3, ms: 9000 },
    { piece: b, correct: 3, ms: 15000 },
    { piece: c, correct: 4, ms: 29000 },
  ]
  const s = settleWorst(rows, (r) => scoreOf(r.correct, r.ms), 'lower', () => 0)
  expect(s.loser.piece.id).toBe(b.id)
  expect(s.tie).toBe(false)
})

test('문구', () => {
  const [p] = drawPieces(2, () => 0.5)
  expect(recordText({ piece: p, correct: 3, ms: 12340 })).toBe('3개 · 12.3초')
  expect(whyText({ piece: p, correct: 1, ms: 8000 })).toBe('1개 맞힘, 8.0초')
})
