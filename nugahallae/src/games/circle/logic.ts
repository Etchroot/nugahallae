import type { Piece } from '../../domain/pieces'

export interface Pt {
  x: number
  y: number
}

/** 평균 반지름이 이보다 작으면 다시 그린다(px) */
export const MIN_RADIUS = 40
/** 중심 둘레로 돈 각도가 이보다 작으면 다시 그린다 */
export const MIN_SWEEP_DEG = 300
/** 시작점과 끝점 사이가 반지름의 이 비율 이상이면 닫히지 않은 것 */
export const MAX_GAP_RATIO = 0.6
/** 선이 이만큼(반 바퀴쯤) 넘게 휘었으면 닫히지 않아도 감점하고 확정한다. 망친 그림을 버리고 다시 그리지 못하게 */
export const LOCK_TURN_DEG = 170
/** 다시 그릴 수 있는 횟수. 그래도 안 되면 0점 */
export const MAX_RETRY = 2
/** 점이 이보다 적으면 그림으로 보지 않는다 */
export const MIN_POINTS = 8
/** 점을 받아들이는 최소 간격(px). 손이 느린 구간에 점이 몰리지 않게 한다 */
export const SAMPLE_GAP = 3

export type Fail = 'small' | 'short' | 'open'

export type Analysis =
  | { ok: true; score: number; cx: number; cy: number; r: number; /** 끝을 잇지 않아 감점된 그림 */ partial?: true }
  | { ok: false; reason: Fail }

export interface CircleRecord {
  piece: Piece
  score: number
}

/** 반지름이 들쭉날쭉한 정도(표준편차 ÷ 평균) → 0~100점(소수 1자리) */
export function scoreOf(cv: number): number {
  return Math.min(100, Math.max(0, Math.round((1 - cv * 4) * 1000) / 10))
}

/** 중심 둘레로 돈 각도(도). 되돌아간 만큼은 빠진다 */
export function sweepDeg(points: Pt[], cx: number, cy: number): number {
  let total = 0
  for (let i = 1; i < points.length; i++) {
    const a = Math.atan2(points[i - 1].y - cy, points[i - 1].x - cx)
    const b = Math.atan2(points[i].y - cy, points[i].x - cx)
    let d = b - a
    if (d > Math.PI) d -= Math.PI * 2
    if (d < -Math.PI) d += Math.PI * 2
    total += d
  }
  return (Math.abs(total) * 180) / Math.PI
}

/** 선의 진행 방향이 바뀐 총량(도). 호를 θ만큼 그리면 중심이 어디든 θ에 가깝다. 떨림은 서로 지워진다 */
export function turnDeg(points: Pt[]): number {
  let total = 0
  let prev: number | null = null
  for (let i = 1; i < points.length; i++) {
    const dx = points[i].x - points[i - 1].x
    const dy = points[i].y - points[i - 1].y
    if (dx === 0 && dy === 0) continue
    const h = Math.atan2(dy, dx)
    if (prev !== null) {
      let d = h - prev
      if (d > Math.PI) d -= Math.PI * 2
      if (d < -Math.PI) d += Math.PI * 2
      total += d
    }
    prev = h
  }
  return (Math.abs(total) * 180) / Math.PI
}

interface Stats {
  cx: number
  cy: number
  /** 중심에서의 평균 거리 */
  r: number
  /** 거리의 표준편차 ÷ 평균 */
  cv: number
}

/**
 * 선 위 점들의 중심(평균)과 중심까지 거리의 평균·표준편차.
 * 손이 느린 곳에 점이 몰려도 치우치지 않게, 선분의 가운데 점을 선분 길이만큼의 비중으로 센다.
 */
export function statsOf(points: Pt[]): Stats {
  const mids: { x: number; y: number; w: number }[] = []
  let total = 0
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]
    const b = points[i]
    const w = Math.hypot(b.x - a.x, b.y - a.y)
    if (w <= 0) continue
    mids.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, w })
    total += w
  }
  if (total <= 0) return { cx: points[0]?.x ?? 0, cy: points[0]?.y ?? 0, r: 0, cv: 0 }
  const cx = mids.reduce((s, m) => s + m.x * m.w, 0) / total
  const cy = mids.reduce((s, m) => s + m.y * m.w, 0) / total
  const dist = mids.map((m) => Math.hypot(m.x - cx, m.y - cy))
  const r = mids.reduce((s, m, i) => s + dist[i] * m.w, 0) / total
  const variance = mids.reduce((s, m, i) => s + (dist[i] - r) * (dist[i] - r) * m.w, 0) / total
  return { cx, cy, r, cv: r > 0 ? Math.sqrt(variance) / r : 0 }
}

/** 한 바퀴를 넘겨 겹쳐 그린 뒷부분은 잘라 낸다 */
function firstTurn(points: Pt[], cx: number, cy: number): Pt[] {
  let total = 0
  for (let i = 1; i < points.length; i++) {
    const a = Math.atan2(points[i - 1].y - cy, points[i - 1].x - cx)
    const b = Math.atan2(points[i].y - cy, points[i].x - cx)
    let d = b - a
    if (d > Math.PI) d -= Math.PI * 2
    if (d < -Math.PI) d += Math.PI * 2
    total += d
    if (Math.abs(total) >= Math.PI * 2) return points.slice(0, i + 1)
  }
  return points
}

/** 그린 점들 → 둥근 정도. 너무 작거나 거의 돌지 않았으면 다시 그리기, 충분히 그리고 끝을 잇지 않았으면 감점 */
export function analyze(points: Pt[]): Analysis {
  if (points.length < MIN_POINTS) return { ok: false, reason: 'small' }
  let s = statsOf(points)
  if (s.r < MIN_RADIUS) return { ok: false, reason: 'small' }
  const used = firstTurn(points, s.cx, s.cy)
  if (used.length < points.length) s = statsOf(used)
  if (s.r < MIN_RADIUS) return { ok: false, reason: 'small' }
  const sweep = sweepDeg(used, s.cx, s.cy)
  const first = used[0]
  const last = used[used.length - 1]
  const gap = Math.hypot(last.x - first.x, last.y - first.y)
  if (sweep < MIN_SWEEP_DEG || gap >= s.r * MAX_GAP_RATIO) {
    if (turnDeg(used) < LOCK_TURN_DEG) return { ok: false, reason: 'short' }
    // 충분히 그리고 끝을 잇지 않은 그림: 틈이 지름만큼 벌어지면 0점이 되게 깎아 확정한다
    const closed = Math.max(0, 1 - gap / (s.r * 2))
    return { ok: true, score: Math.round(scoreOf(s.cv) * closed * 10) / 10, cx: s.cx, cy: s.cy, r: s.r, partial: true }
  }
  return { ok: true, score: scoreOf(s.cv), cx: s.cx, cy: s.cy, r: s.r }
}

export const PARTIAL_NOTE = '끝을 잇지 않아 감점'

export function failText(reason: Fail): string {
  if (reason === 'small') return '더 크게 그리기'
  if (reason === 'short') return '한 바퀴 다 돌리기'
  return '시작한 곳까지 잇기'
}

export function pathOf(points: Pt[]): string {
  return points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('')
}

export function recordText(r: CircleRecord): string {
  return `${r.score.toFixed(1)}점`
}

export function whyText(r: CircleRecord): string {
  return `${r.score.toFixed(1)}점으로 가장 낮음`
}
