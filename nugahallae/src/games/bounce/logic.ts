import type { Piece } from '../../domain/pieces'
import type { Rng } from '../../domain/rng'

/** 판의 가로(칸 수와 같다)와 세로 */
export const BOARD_W = 5
export const BOARD_H = 5
export const SLOT_COUNT = 5
export const PROBLEM_COUNT = 5
/** 한 문제를 고를 수 있는 시간 */
export const LIMIT_MS = 6000

export interface Problem {
  /** 위쪽 출발점의 가로 위치 0~BOARD_W */
  x0: number
  /** 한 칸 내려갈 때 가로로 가는 거리(오른쪽이 +) */
  slope: number
}

export interface Pt {
  x: number
  y: number
}

export interface BounceRecord {
  piece: Piece
  correct: number
  /** 고르는 데 걸린 시간 합(ms) */
  ms: number
}

/** 펼치기 방식: 벽을 거울로 보고 곧게 나아간 위치를 판 안으로 접는다 */
export function landingX(p: Problem, w = BOARD_W, h = BOARD_H): number {
  const u = p.x0 + p.slope * h
  const m = ((u % (2 * w)) + 2 * w) % (2 * w)
  return m <= w ? m : 2 * w - m
}

export function slotOf(x: number): number {
  return Math.min(SLOT_COUNT - 1, Math.max(0, Math.floor(x)))
}

export function answerOf(p: Problem): number {
  return slotOf(landingX(p))
}

/** 실제로 지나가는 꺾은선(출발점, 벽에 닿는 점들, 도착점) */
export function pathPoints(p: Problem, w = BOARD_W, h = BOARD_H): Pt[] {
  const pts: Pt[] = [{ x: p.x0, y: 0 }]
  let x = p.x0
  let y = 0
  let s = p.slope
  for (let guard = 0; guard < 100; guard++) {
    if (s === 0) break
    const dyToWall = s > 0 ? (w - x) / s : (0 - x) / s
    if (y + dyToWall >= h) break
    y += dyToWall
    x = s > 0 ? w : 0
    s = -s
    pts.push({ x, y })
  }
  pts.push({ x: x + s * (h - y), y: h })
  return pts
}

/** 꺾은선 위에서 전체 길이의 f(0~1)만큼 간 지점 */
export function pointAt(pts: readonly Pt[], f: number): Pt {
  const lens = pts.slice(1).map((q, i) => Math.hypot(q.x - pts[i].x, q.y - pts[i].y))
  const total = lens.reduce((a, b) => a + b, 0)
  let left = Math.min(1, Math.max(0, f)) * total
  for (let i = 0; i < lens.length; i++) {
    if (left <= lens[i] || i === lens.length - 1) {
      const r = lens[i] === 0 ? 0 : Math.min(1, left / lens[i])
      return { x: pts[i].x + (pts[i + 1].x - pts[i].x) * r, y: pts[i].y + (pts[i + 1].y - pts[i].y) * r }
    }
    left -= lens[i]
  }
  return pts[pts.length - 1]
}

/**
 * 문제 n개(사람마다 새로 만든다). i번째 문제의 난이도 단계는 누구에게나 같고, 뒤로 갈수록 가로로 더 멀리 가서 더 많이 튕긴다.
 * 칸의 경계 가까이에 떨어지는 문제는 헷갈리므로 버린다.
 */
export function makeProblems(rng: Rng, n = PROBLEM_COUNT): Problem[] {
  const out: Problem[] = []
  for (let i = 0; i < n; i++) {
    let chosen: Problem | null = null
    for (let t = 0; t < 60 && !chosen; t++) {
      const x0 = 0.5 + Math.min(BOARD_W - 1, Math.floor(rng() * BOARD_W))
      const travel = 2 + i * 1.2 + rng() * 3 + t * 0.13
      const sign = rng() < 0.5 ? -1 : 1
      const p: Problem = { x0, slope: (sign * travel) / BOARD_H }
      const x = landingX(p)
      const frac = x - Math.floor(x)
      if (x < BOARD_W && frac >= 0.2 && frac <= 0.8) chosen = p
    }
    out.push(chosen ?? { x0: 2.5, slope: (2.5 + i) / BOARD_H })
  }
  return out
}

/** 한 값으로 만든 점수: 정답이 많을수록, 같으면 빨리 고를수록 높다 */
export function scoreOf(correct: number, ms: number): number {
  return correct * 1000 - Math.min(999, Math.round(ms / 100) / 10)
}

export function recordText(r: BounceRecord): string {
  return `${r.correct}개 · ${(r.ms / 1000).toFixed(1)}초`
}

export function whyText(r: BounceRecord): string {
  return `${r.correct}개 맞힘, ${(r.ms / 1000).toFixed(1)}초`
}
