import type { Piece } from '../../domain/pieces'
import type { Rng } from '../../domain/rng'

/** 한 사람이 던지는 횟수 */
export const SHOTS = 3
/** 한 사람의 제한 시간. 지나면 남은 발은 0점 */
export const LIMIT_MS = 20000
/** 연달아 두 번 눌려 두 발이 한꺼번에 나가지 않게 하는 잠금 */
export const THROW_LOCK_MS = 250
/** 조준점이 흔들리는 폭(과녁 반지름 = 1) */
export const SWAY_AMP = 0.85

export interface Sway {
  /** 가로·세로 한 바퀴 시간(ms). 서로 달라서 매듭 모양으로 돈다 */
  px: number
  py: number
  /** 시작 위상(라디안) */
  phx: number
  phy: number
}

export interface Point {
  x: number
  y: number
}

export interface DartRecord {
  piece: Piece
  shots: number[]
  sum: number
}

const unit = (rng: Rng) => Math.min(0.999999, Math.max(0, rng()))

/** 게임을 시작할 때 한 번 만든다. 빠르기(px·py)는 모두 같다 */
export function makeSway(rng: Rng): Sway {
  return {
    px: 1500 + Math.floor(unit(rng) * 5) * 100,
    py: 1000 + Math.floor(unit(rng) * 4) * 100,
    phx: unit(rng) * Math.PI * 2,
    phy: unit(rng) * Math.PI * 2,
  }
}

/** 사람마다 시작 위치만 새로 뽑는다. 앞사람을 보고 박자를 외우지 못하게 하고, 빠르기는 같게 둔다 */
export function rephase(sway: Sway, rng: Rng): Sway {
  return { ...sway, phx: unit(rng) * Math.PI * 2, phy: unit(rng) * Math.PI * 2 }
}

/** 시작 후 경과 시간 → 조준점 위치(과녁 중심 0,0 / 반지름 1) */
export function aimAt(sway: Sway, elapsedMs: number): Point {
  return {
    x: SWAY_AMP * Math.sin((elapsedMs / sway.px) * Math.PI * 2 + sway.phx),
    y: SWAY_AMP * Math.sin((elapsedMs / sway.py) * Math.PI * 2 + sway.phy),
  }
}

export function distanceOf(p: Point): number {
  return Math.hypot(p.x, p.y)
}

/** 중심에서의 거리 → 점수. 반지름을 10칸으로 나눠 안쪽부터 10, 9, … 1점, 과녁 밖은 0점 */
export function scoreOf(distance: number): number {
  if (distance >= 1) return 0
  return 10 - Math.floor(distance * 10 + 1e-9)
}

/** 못 던진 발은 0점으로 채운다 */
export function makeRecord(piece: Piece, shots: number[]): DartRecord {
  const full = [...shots.slice(0, SHOTS)]
  while (full.length < SHOTS) full.push(0)
  return { piece, shots: full, sum: full.reduce((a, b) => a + b, 0) }
}

export function recordText(r: DartRecord): string {
  return `${r.sum}점 (${r.shots.join(' · ')})`
}

export function whyText(r: DartRecord): string {
  return `합계 ${r.sum}점으로 가장 낮음`
}
