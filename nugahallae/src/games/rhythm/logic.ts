import type { Piece } from '../../domain/pieces'
import type { Rng } from '../../domain/rng'

/** 들려주는 박자 수 = 이어서 눌러야 하는 횟수 */
export const BEATS = 4
/** 시작을 누른 뒤 첫 박자까지 */
export const LEAD_MS = 700
/** 마지막 박자 뒤 이 시간 안에 다 눌러야 한다 */
export const TAP_LIMIT_MS = 8000
/** 원이 번쩍이는 시간 */
export const FLASH_MS = 140

export interface RhythmRecord {
  piece: Piece
  /** 누른 간격과 박자 간격의 차이 합(ms) */
  err: number
}

/** 박자 간격: 500~900ms 중 하나(100ms 단위). 게임을 시작할 때 한 번 정해 모두 같게 쓴다 */
export function pickInterval(rng: Rng): number {
  return 500 + Math.min(4, Math.max(0, Math.floor(rng() * 5))) * 100
}

/** i번째(0부터) 박자가 울리는 시각. 시작을 누른 순간이 0 */
export function beatTime(interval: number, i: number): number {
  return LEAD_MS + i * interval
}

/** i번째(0부터) 누름의 이상적인 시각 */
export function idealTime(interval: number, i: number): number {
  return LEAD_MS + (BEATS + i) * interval
}

/** 경과 시간까지 울린 박자 수 */
export function beatsDue(interval: number, elapsedMs: number): number {
  if (elapsedMs < LEAD_MS) return 0
  return Math.min(BEATS, Math.floor((elapsedMs - LEAD_MS) / interval) + 1)
}

/** 이 시각부터 누름을 받는다. 박자를 따라 같이 누른 것은 세지 않는다 */
export function tapOpenAt(interval: number): number {
  return beatTime(interval, BEATS - 1) + interval * 0.4
}

export function deadlineAt(interval: number): number {
  return beatTime(interval, BEATS - 1) + TAP_LIMIT_MS
}

/**
 * 누른 시각들 → 오차 합. 누른 간격(세 번)이 박자 간격과 얼마나 다른지만 본다.
 * 첫 누름을 언제 시작했는지는 따지지 않는다(숨을 고르고 시작해도 불리하지 않게).
 * 못 누른 횟수마다 간격만큼 더한다
 */
export function errorOf(taps: number[], interval: number): number {
  const used = taps.slice(0, BEATS)
  let sum = 0
  for (let i = 1; i < used.length; i++) sum += Math.abs(used[i] - used[i - 1] - interval)
  return Math.round(sum + (BEATS - used.length) * interval)
}

export function recordText(r: RhythmRecord): string {
  return `오차 ${r.err}ms`
}

export function whyText(r: RhythmRecord): string {
  return `오차 ${r.err}ms로 가장 어긋남`
}
