import type { Piece } from '../../domain/pieces'

/** 결과 화면에 함께 보여 줄 내용: 벌칙 이유 한 줄과(있으면) 기록 순위. */
export interface ResultRow {
  piece: Piece
  text: string
}
export interface ResultDetail {
  reason?: string
  rows?: ResultRow[]
}

// 게임 화면이 끝나는 순간 채우고, 결과 화면이 읽는다. 게임을 시작할 때 비운다.
let current: ResultDetail = {}

export function setResultReason(reason: string): void {
  current = { ...current, reason }
}
export function setResultRows(rows: ResultRow[]): void {
  current = { ...current, rows }
}
export function getResultDetail(): ResultDetail {
  return current
}
export function clearResultDetail(): void {
  current = {}
}
