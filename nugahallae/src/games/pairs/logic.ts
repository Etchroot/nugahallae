import type { Rng } from '../../domain/rng'

/** 카드 그림 8가지(참가자 동물과 헷갈리지 않게 음식·사물만) */
export const FACES = ['🍎', '🍕', '🍩', '🍉', '⚽', '🎈', '🔑', '🌂'] as const
/** 다른 그림을 뒤집었을 때 다시 덮일 때까지 */
export const MISMATCH_MS = 900

export interface PairsState {
  /** 카드 자리별 그림 번호(FACES의 인덱스) */
  deck: number[]
  /** 카드 자리별로 맞춘 사람(order 인덱스). 아직이면 null */
  owner: (number | null)[]
  /** 지금 뒤집혀 있는(아직 짝이 안 된) 카드 자리 */
  open: number[]
  turn: number
  scores: number[]
  phase: 'pick' | 'mismatch' | 'done'
}

export function makeDeck(rng: Rng): number[] {
  const deck = FACES.flatMap((_, f) => [f, f])
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rng() * (i + 1)))
    ;[deck[i], deck[j]] = [deck[j], deck[i]]
  }
  return deck
}

export function initPairs(rng: Rng, players: number): PairsState {
  const deck = makeDeck(rng)
  return {
    deck,
    owner: deck.map(() => null),
    open: [],
    turn: 0,
    scores: Array.from({ length: players }, () => 0),
    phase: 'pick',
  }
}

/** 카드 한 장 뒤집기. 받아들일 수 없는 입력이면 같은 객체를 그대로 돌려준다 */
export function flipCard(s: PairsState, i: number): PairsState {
  if (s.phase !== 'pick') return s
  if (i < 0 || i >= s.deck.length || s.owner[i] !== null || s.open.includes(i)) return s
  if (s.open.length === 0) return { ...s, open: [i] }
  const first = s.open[0]
  if (s.deck[first] !== s.deck[i]) return { ...s, open: [first, i], phase: 'mismatch' }
  const owner = s.owner.slice()
  owner[first] = s.turn
  owner[i] = s.turn
  const scores = s.scores.slice()
  scores[s.turn] += 1
  const done = owner.every((o) => o !== null)
  // 맞히면 같은 사람이 한 번 더
  return { ...s, owner, scores, open: [], phase: done ? 'done' : 'pick' }
}

/** 다른 그림 두 장을 다시 덮고 다음 사람에게 넘긴다 */
export function endMismatch(s: PairsState): PairsState {
  if (s.phase !== 'mismatch') return s
  return { ...s, open: [], turn: (s.turn + 1) % s.scores.length, phase: 'pick' }
}

export function loseText(pairs: number): string {
  return pairs === 0 ? '한 쌍도 못 찾음' : `${pairs}쌍, 가장 적음`
}
