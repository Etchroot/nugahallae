import type { Piece } from '../../domain/pieces'
import type { Rng } from '../../domain/rng'

export type Dir = 'left' | 'right'

/** 한 사람이 피할 수 있는 최대 횟수 */
export const MAX_DODGES = 10

export interface ChamRecord {
  piece: Piece
  dodges: number
}

/** 폰이 볼 방향. 사람마다, 판마다 새로 뽑는다(같은 순서를 주면 뒤 사람이 외운다) */
export function phoneDir(rng: Rng): Dir {
  return rng() < 0.5 ? 'left' : 'right'
}

export interface Judged {
  dodges: number
  /** 폰과 같은 쪽을 봤는지 */
  caught: boolean
  /** 이 사람의 차례가 끝났는지(걸렸거나 최대 횟수를 채움) */
  over: boolean
}

export function judge(dodges: number, mine: Dir, phone: Dir): Judged {
  if (mine === phone) return { dodges, caught: true, over: true }
  const n = dodges + 1
  return { dodges: n, caught: false, over: n >= MAX_DODGES }
}

export function recordText(r: ChamRecord): string {
  return `${r.dodges}번 피함`
}

export function whyText(r: ChamRecord): string {
  return r.dodges === 0 ? '한 번도 못 피함' : `${r.dodges}번만 피함`
}
