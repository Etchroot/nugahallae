import type { Rng } from '../../domain/rng'

export type Face = 'front' | 'back'

/** 이만큼 돌아도 한 명으로 좁혀지지 않으면 남은 사람 중에서 무작위로 정한다(끝없이 이어지지 않게) */
export const MAX_ROUNDS = 12

export interface CoinState {
  /** 아직 남은 사람(order의 인덱스, 차례 순) */
  alive: number[]
  /** alive 안에서 지금 던질 사람의 위치 */
  pos: number
  /** 이번 바퀴에 나온 면(order 인덱스 → 면) */
  faces: Record<number, Face>
  /** 끝난 바퀴 수 */
  round: number
  /** 직전 던지기로 바퀴가 끝났다면 그 결과. narrow: 뒷면만 남음, again: 모두 앞면이라 그대로 */
  roundEnd: 'narrow' | 'again' | null
  loser: number | null
}

export function initCoin(count: number): CoinState {
  return {
    alive: Array.from({ length: count }, (_, i) => i),
    pos: 0,
    faces: {},
    round: 0,
    roundEnd: null,
    loser: null,
  }
}

export function flipCoin(rng: Rng): Face {
  return rng() < 0.5 ? 'front' : 'back'
}

export function currentPlayer(s: CoinState): number {
  return s.alive[s.pos]
}

/** 지금 차례인 사람의 결과를 반영한다. 바퀴의 마지막 사람이면 남을 사람을 가린다 */
export function applyFlip(s: CoinState, face: Face, rng: Rng): CoinState {
  if (s.loser !== null) return s
  const faces = { ...s.faces, [currentPlayer(s)]: face }
  if (s.pos + 1 < s.alive.length) return { ...s, pos: s.pos + 1, faces, roundEnd: null }

  const backs = s.alive.filter((i) => faces[i] === 'back')
  const round = s.round + 1
  if (backs.length === 1) return { ...s, alive: backs, pos: 0, faces, round, roundEnd: 'narrow', loser: backs[0] }

  const alive = backs.length === 0 ? s.alive : backs
  const roundEnd = backs.length === 0 ? 'again' : 'narrow'
  if (round >= MAX_ROUNDS) {
    const loser = alive[Math.min(alive.length - 1, Math.floor(rng() * alive.length))]
    return { ...s, alive, pos: 0, faces, round, roundEnd, loser }
  }
  return { alive, pos: 0, faces: {}, round, roundEnd, loser: null }
}
