import type { Piece } from '../../domain/pieces'
import type { Rng } from '../../domain/rng'

export const PADS = 4
export const START_LEN = 3
export const MAX_LEN = 10
/** 보여 주기 시작 전 숨 고르는 시간 */
export const LEAD_MS = 500
/** 칸 하나가 깜빡이는 간격과 켜져 있는 시간 */
export const STEP_MS = 480
export const ON_MS = 320

export interface SequenceRecord {
  piece: Piece
  /** 통과한 가장 긴 길이. 첫 단계에서 틀리면 0 */
  passed: number
}

/** 한 사람의 전체 순서(최대 길이). 사람마다 새로 뽑고, 단계가 오를 때 이 순서의 앞부분을 이어 쓴다 */
export function makeSequence(rng: Rng): number[] {
  return Array.from({ length: MAX_LEN }, () => Math.min(PADS - 1, Math.floor(rng() * PADS)))
}

/** 길이 len 단계에서 pos번째로 pad를 눌렀을 때 */
export function judge(seq: number[], len: number, pos: number, pad: number): 'wrong' | 'more' | 'cleared' {
  if (seq[pos] !== pad) return 'wrong'
  return pos + 1 >= len ? 'cleared' : 'more'
}

/** 길이 len을 다 보여 주는 데 걸리는 시간 */
export function showMs(len: number): number {
  return LEAD_MS + len * STEP_MS
}

export function recordText(r: SequenceRecord): string {
  return r.passed === 0 ? '통과 못 함' : `${r.passed}개까지 통과`
}

export function whyText(r: SequenceRecord): string {
  return r.passed === 0 ? '하나도 통과 못 함' : `${r.passed}개까지만 통과`
}
