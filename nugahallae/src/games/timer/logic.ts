import type { Piece } from '../../domain/pieces'
import type { Rng } from '../../domain/rng'

export const BLIND_MS = 1500

export interface TimerRecord {
  piece: Piece
  /** 실제로 멈춘 시간(초) */
  v: number
  /** 목표와의 차이(초, 절댓값) */
  d: number
}

/** 5.0~10.0초, 0.1초 단위 */
export function pickTarget(rng: Rng): number {
  const tenths = Math.min(100, 50 + Math.floor(rng() * 51))
  return tenths / 10
}

export function displayElapsed(ms: number): string {
  return ms > BLIND_MS ? '?.??' : (ms / 1000).toFixed(2)
}

export function makeRecord(piece: Piece, elapsedMs: number, target: number): TimerRecord {
  const v = elapsedMs / 1000
  // 화면에 보이는 0.01초 단위로 맞춰 같은 표시값은 동점으로 친다
  return { piece, v, d: Math.round(Math.abs(v - target) * 100) / 100 }
}

/** 멈춘 직후 화면용: 큰 숫자가 이미 멈춘 시간을 보여 주므로 차이만 적는다 */
export function diffText(r: TimerRecord): string {
  return `목표와 ${r.d.toFixed(2)}초 차이`
}

export function recordText(r: TimerRecord): string {
  return `${r.v.toFixed(2)}초 (±${r.d.toFixed(2)})`
}
