import type { Piece } from '../../domain/pieces'
import type { Rng } from '../../domain/rng'

export const ROUNDS = 10
export const PENALTY_MS = 1000
/** 한 사람의 상한 시간 */
export const MAX_MS = 30000

/** 0 가위, 1 바위, 2 보 */
export type Hand = 0 | 1 | 2
export type Order = 'win' | 'lose' | 'tie'

export const HANDS: readonly { name: string; emoji: string }[] = [
  { name: '가위', emoji: '✌️' },
  { name: '바위', emoji: '✊' },
  { name: '보', emoji: '🖐️' },
]
export const ORDERS: readonly Order[] = ['win', 'lose', 'tie']
export const ORDER_TEXT: Record<Order, string> = { win: '이겨라', lose: '져라', tie: '비겨라' }

export interface Question {
  hand: Hand
  order: Order
}

export interface RpsRecord {
  piece: Piece
  /** 걸린 시간(벌점 포함, 10ms 단위) */
  ms: number
}

const pick3 = (rng: Rng) => Math.min(2, Math.max(0, Math.floor(rng() * 3)))

/** 화면의 손과 지시에 맞는 손. 가위<바위<보<가위 순으로 이긴다 */
export function answerFor(q: Question): Hand {
  if (q.order === 'tie') return q.hand
  return ((q.hand + (q.order === 'win' ? 1 : 2)) % 3) as Hand
}

/** 모두가 같이 풀 문제. 바로 앞 문제와 똑같은 문제는 나오지 않는다 */
export function makeQuestions(rng: Rng, count = ROUNDS): Question[] {
  const out: Question[] = []
  for (let i = 0; i < count; i++) {
    let hand = pick3(rng) as Hand
    const order = ORDERS[pick3(rng)]
    const prev = out[i - 1]
    if (prev && prev.hand === hand && prev.order === order) hand = ((hand + 1) % 3) as Hand
    out.push({ hand, order })
  }
  return out
}

export function makeRecord(piece: Piece, ms: number): RpsRecord {
  return { piece, ms: Math.round(Math.min(MAX_MS, Math.max(0, ms)) / 10) * 10 }
}

export const sec = (ms: number) => (ms / 1000).toFixed(2)

export function recordText(r: RpsRecord): string {
  return `${sec(r.ms)}초`
}

export function whyText(r: RpsRecord): string {
  return `${sec(r.ms)}초로 가장 느림`
}
