import type { Piece } from '../../domain/pieces'
import type { Rng } from '../../domain/rng'

/** 길은 0(왼쪽 끝)~1(오른쪽 끝). 위치는 차의 앞머리 기준 */
export const ENTRY = 0.44
export const EXIT = 0.86
/** 차가 출발하는 자리(앞머리). 차 폭(길의 약 0.13)만큼 안쪽이라 출발 전에도 차가 다 보인다. 터널도 같이 0.1 옮겨 거리·난이도는 그대로 */
export const START_X = 0.14
export const ROUNDS = 3
/** 터널을 다 지나고도 이만큼 안 누르면 그 차이로 자동 확정 */
export const AUTO_MS = 2000
/** 시작 버튼의 연타가 곧바로 누르기로 처리되지 않게 하는 잠금 */
export const PRESS_LOCK_MS = 300

/** 속도 구간(길 전체를 1로 본 초당 이동량). 세 번이 서로 다른 구간에서 나온다 */
const BANDS: readonly [number, number][] = [
  [0.17, 0.22],
  [0.25, 0.31],
  [0.34, 0.42],
]

export interface TunnelRecord {
  piece: Piece
  /** 판마다의 시간 차이(초, 소수 2자리) */
  diffs: number[]
  total: number
}

const round2 = (n: number) => Math.round(n * 100) / 100

/** 세 번의 속도. 구간 순서를 섞어 매번 다른 빠르기가 된다 */
export function makeSpeeds(rng: Rng): number[] {
  const bands = [...BANDS]
  for (let i = bands.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rng() * (i + 1)))
    ;[bands[i], bands[j]] = [bands[j], bands[i]]
  }
  return bands.map(([lo, hi]) => lo + rng() * (hi - lo))
}

/** 출발 뒤 t(ms)의 앞머리 위치(끝없이 등속) */
export function carX(speed: number, tMs: number): number {
  return START_X + (speed * tMs) / 1000
}

/** 앞머리가 터널 끝에 닿는 시각(ms) */
export function exitMs(speed: number): number {
  return ((EXIT - START_X) / speed) * 1000
}

/** 누른 시각과 실제로 나오는 시각의 차이(초). 양수면 늦게 누른 것 */
export function signedDiff(speed: number, pressMs: number): number {
  return round2((pressMs - exitMs(speed)) / 1000)
}

export function isOverdue(speed: number, tMs: number): boolean {
  return tMs >= exitMs(speed) + AUTO_MS
}

export function diffText(signed: number): string {
  if (signed === 0) return '딱 맞음'
  return `${Math.abs(signed).toFixed(2)}초 ${signed > 0 ? '늦음' : '빠름'}`
}

export function makeRecord(piece: Piece, signedDiffs: number[]): TunnelRecord {
  const diffs = signedDiffs.map((d) => Math.abs(d))
  return { piece, diffs, total: round2(diffs.reduce((a, b) => a + b, 0)) }
}

export function recordText(r: TunnelRecord): string {
  return `차이 합 ${r.total.toFixed(2)}초`
}

export function whyText(r: TunnelRecord): string {
  return `차이 합 ${r.total.toFixed(2)}초`
}
