import type { Piece } from '../../domain/pieces'

export const MAX_KICKS = 30
/** 높이는 0(바닥)~1(무대 꼭대기) */
export const FOOT = 0.2
export const PEAK = 0.92
/** 찰 수 있는 구간 */
export const ZONE_LO = 0.05
export const ZONE_HI = 0.48
/** 한 번 차올린 제기가 발 높이로 돌아오기까지: 처음 1.3초, 찰 때마다 25ms씩 줄어 0.8초까지 */
export const FIRST_FLIGHT_MS = 1300
export const FLIGHT_STEP_MS = 25
export const MIN_FLIGHT_MS = 800
/** 찬 직후의 연타는 무시한다(제기가 구간을 벗어나기 전의 두 번째 탭) */
export const KICK_LOCK_MS = 150

export interface JegiRecord {
  piece: Piece
  kicks: number
}

/** kicks번 찬 뒤의 제기가 발 높이로 돌아오는 데 걸리는 시간 */
export function flightMs(kicks: number): number {
  return Math.max(MIN_FLIGHT_MS, FIRST_FLIGHT_MS - FLIGHT_STEP_MS * Math.max(0, kicks))
}

/** 찬 뒤 ms가 지났을 때의 높이(포물선). 발 높이에서 올라 PEAK를 찍고 바닥(0)까지 떨어진다 */
export function heightAt(kicks: number, ms: number): number {
  const u = Math.max(0, ms) / flightMs(kicks)
  return Math.max(0, FOOT + 4 * (PEAK - FOOT) * u * (1 - u))
}

/** 찬 뒤 바닥에 닿는 시각 */
export function groundMs(kicks: number): number {
  return (flightMs(kicks) * (1 + Math.sqrt(1 + FOOT / (PEAK - FOOT)))) / 2
}

export function inZone(height: number): boolean {
  return height >= ZONE_LO && height <= ZONE_HI
}

/** 찬 뒤 ms에 누르면 다시 찰 수 있는지: 내려오는 중이고 구간 안 */
export function canKick(kicks: number, ms: number): boolean {
  return ms >= flightMs(kicks) / 2 && ms < groundMs(kicks) && inZone(heightAt(kicks, ms))
}

export function makeRecord(piece: Piece, kicks: number): JegiRecord {
  return { piece, kicks: Math.min(MAX_KICKS, Math.max(0, kicks)) }
}

export function recordText(r: JegiRecord): string {
  return `${r.kicks}번`
}

export function whyText(r: JegiRecord): string {
  return `${r.kicks}번으로 가장 적음`
}
