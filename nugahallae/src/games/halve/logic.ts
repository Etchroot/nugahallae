import type { Piece } from '../../domain/pieces'
import type { Rng } from '../../domain/rng'

export interface Pt {
  x: number
  y: number
}

/** 도형을 그리는 정사각형 판의 한 변(SVG 단위) */
export const BOX = 300
/** 이보다 짧은 선은 방향을 알기 어려워 받지 않는다 */
export const MIN_STROKE = 24
/** 한 조각이 전체의 이 비율보다 작으면 스치기만 한 것으로 본다 */
const MIN_PART = 0.002

export interface Cut {
  /** 두 조각(왼쪽 조각이 먼저) */
  parts: [Pt[], Pt[]]
  /** 두 조각의 넓이 비율(%, 소수 1자리). 합은 100 */
  pct: [number, number]
  /** 50%와의 차이(소수 1자리) */
  diff: number
}

export interface HalveRecord {
  piece: Piece
  pct: [number, number]
  diff: number
}

const unit = (rng: Rng) => Math.min(0.999999, Math.max(0, rng()))

/** 꼭짓점 수(5~7) */
export function drawSides(rng: Rng): number {
  return 5 + Math.floor(unit(rng) * 3)
}

/** 볼록 다각형(꼭짓점 5~7개). 타원 위의 점을 각도 순서로 이으면 늘 볼록하다. */
export function makePolygon(rng: Rng, n: number = drawSides(rng)): Pt[] {
  const rot = unit(rng) * Math.PI * 2
  const squash = 0.72 + 0.28 * unit(rng)
  const r = BOX * 0.38
  return Array.from({ length: n }, (_, i) => {
    const a = rot + ((i + 0.2 + 0.6 * unit(rng)) / n) * Math.PI * 2
    return { x: BOX / 2 + r * Math.cos(a), y: BOX / 2 + r * squash * Math.sin(a) }
  })
}

/**
 * 사람마다 다른 도형. 앞사람이 그은 선을 기준 삼아 베낄 수 없게 새로 만들되,
 * 꼭짓점 수는 모두 같게 해 난이도를 맞춘다.
 */
export function makePolygons(rng: Rng, players: number): Pt[][] {
  const n = drawSides(rng)
  return Array.from({ length: players }, () => makePolygon(rng, n))
}

/** 신발끈 공식 */
export function area(poly: Pt[]): number {
  let s = 0
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i]
    const q = poly[(i + 1) % poly.length]
    s += p.x * q.y - q.x * p.y
  }
  return Math.abs(s) / 2
}

export function centroid(poly: Pt[]): Pt {
  const n = Math.max(1, poly.length)
  return { x: poly.reduce((a, p) => a + p.x, 0) / n, y: poly.reduce((a, p) => a + p.y, 0) / n }
}

/** 점 p가 직선 a→b의 어느 쪽에 있는지(부호) */
function side(a: Pt, b: Pt, p: Pt): number {
  return (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)
}

/** 볼록 다각형을 a, b를 지나는 직선으로 자른다. 직선이 도형을 지나지 않으면 null */
export function cutPolygon(poly: Pt[], a: Pt, b: Pt): [Pt[], Pt[]] | null {
  if (a.x === b.x && a.y === b.y) return null
  const one: Pt[] = []
  const two: Pt[] = []
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i]
    const q = poly[(i + 1) % poly.length]
    const sp = side(a, b, p)
    const sq = side(a, b, q)
    if (sp >= 0) one.push(p)
    if (sp <= 0) two.push(p)
    if ((sp > 0 && sq < 0) || (sp < 0 && sq > 0)) {
      const t = sp / (sp - sq)
      const hit = { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t }
      one.push(hit)
      two.push(hit)
    }
  }
  if (one.length < 3 || two.length < 3) return null
  const total = area(poly)
  if (area(one) < total * MIN_PART || area(two) < total * MIN_PART) return null
  return [one, two]
}

function inside(poly: Pt[], p: Pt): boolean {
  let pos = 0
  let neg = 0
  for (let i = 0; i < poly.length; i++) {
    const s = side(poly[i], poly[(i + 1) % poly.length], p)
    if (s > 0) pos++
    else if (s < 0) neg++
  }
  return pos === 0 || neg === 0
}

function crosses(a: Pt, b: Pt, c: Pt, d: Pt): boolean {
  const s1 = side(a, b, c)
  const s2 = side(a, b, d)
  const s3 = side(c, d, a)
  const s4 = side(c, d, b)
  return s1 * s2 < 0 && s3 * s4 < 0
}

/** 그은 선(선분)이 도형에 닿았는지: 끝점이 안에 있거나 변을 가로지른다 */
export function strokeHits(poly: Pt[], a: Pt, b: Pt): boolean {
  if (inside(poly, a) || inside(poly, b)) return true
  return poly.some((p, i) => crosses(a, b, p, poly[(i + 1) % poly.length]))
}

export function strokeLength(a: Pt, b: Pt): number {
  return Math.hypot(b.x - a.x, b.y - a.y)
}

/**
 * 그은 선으로 도형을 나눈 결과. 선은 양쪽으로 끝까지 이어진 직선으로 본다.
 * 선이 도형에 닿지 않았거나 스치기만 했으면 null(다시 긋기).
 */
export function cutResult(poly: Pt[], a: Pt, b: Pt): Cut | null {
  if (!strokeHits(poly, a, b)) return null
  const cut = cutPolygon(poly, a, b)
  if (!cut) return null
  const ca = centroid(cut[0])
  const cb = centroid(cut[1])
  const leftFirst = Math.abs(ca.x - cb.x) > 1e-6 ? ca.x < cb.x : ca.y <= cb.y
  const parts: [Pt[], Pt[]] = leftFirst ? cut : [cut[1], cut[0]]
  const first = Math.round((area(parts[0]) / area(poly)) * 1000) / 10
  const second = Math.round((100 - first) * 10) / 10
  return { parts, pct: [first, second], diff: Math.round(Math.abs(first - 50) * 10) / 10 }
}

export function pctText(pct: [number, number]): string {
  return `${pct[0].toFixed(1)}% : ${pct[1].toFixed(1)}%`
}

export function recordText(r: HalveRecord): string {
  return pctText(r.pct)
}

export function whyText(r: HalveRecord): string {
  return `${pctText(r.pct)}로 반반에서 가장 벗어남`
}

export function pointsAttr(poly: Pt[]): string {
  return poly.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
}
