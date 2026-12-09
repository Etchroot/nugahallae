import type { Piece } from '../../domain/pieces'
import type { Rng } from '../../domain/rng'

export const ROUNDS = 10
// 한 버튼만 연타(정답률 1/3)하면 정직하게 푼 사람보다 느리도록 3초. 1초일 때는 연타가 더 빨랐다
export const PENALTY_MS = 3000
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

/** 지시 구성: 누구에게나 같은 비율(열 문제면 이겨라 4·져라 3·비겨라 3)을 순서만 섞어 준다 */
export function orderMix(rng: Rng, count = ROUNDS): Order[] {
  const mix = Array.from({ length: count }, (_, i) => ORDERS[i % ORDERS.length])
  for (let i = mix.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.max(0, Math.floor(rng() * (i + 1))))
    ;[mix[i], mix[j]] = [mix[j], mix[i]]
  }
  return mix
}

/** 한 사람이 풀 문제. 사람마다 새로 뽑되 지시 비율은 같다. 바로 앞 문제와 똑같은 문제는 나오지 않는다 */
export function makeQuestions(rng: Rng, count = ROUNDS): Question[] {
  const out: Question[] = []
  const mix = orderMix(rng, count)
  for (let i = 0; i < count; i++) {
    let hand = pick3(rng) as Hand
    const order = mix[i]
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
