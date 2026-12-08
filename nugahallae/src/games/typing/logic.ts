import type { Piece } from '../../domain/pieces'
import type { Rng } from '../../domain/rng'

/** 첫 글자를 친 뒤로 이 시간이 지나면 끝난다 */
export const LIMIT_MS = 40000
/** 시간 안에 못 친 글자 하나가 기록에 더하는 시간 */
export const LEFT_PENALTY_MS = 100

/** 10~14자(띄어쓰기 포함)의 일상 문장 */
export const SENTENCES: readonly string[] = [
  '오늘 점심 뭐 먹을까요',
  '내일은 일찍 일어날게요',
  '우산을 꼭 챙겨 가세요',
  '창문 좀 열어 줄래요',
  '버스가 방금 떠났어요',
  '주말에 같이 걸을까요',
  '숙제는 벌써 끝냈어요',
  '고양이가 낮잠을 자요',
  '커피 한 잔 마실래요',
  '책상 위를 닦았어요',
  '밖에 눈이 많이 와요',
  '저녁엔 국수를 삶아요',
  '전화기를 깜빡 잊었네요',
  '빨래를 널고 올게요',
  '약속 시간에 늦지 마요',
  '여기 앉아도 괜찮아요',
  '계단을 천천히 내려가요',
  '오랜만에 얼굴 봤네요',
  '꽃병에 물을 갈았어요',
  '문을 살짝 닫아 주세요',
]

export interface TypingRecord {
  piece: Piece
  /** 첫 글자부터 다 칠 때까지. 못 쳤으면 LIMIT_MS */
  ms: number
  /** 못 친 글자 수(다 쳤으면 0) */
  left: number
}

/** 이번 판의 문장. 모두에게 같은 문장을 준다 */
export function pickSentence(rng: Rng): string {
  return SENTENCES[Math.min(SENTENCES.length - 1, Math.floor(rng() * SENTENCES.length))]
}

/** 입력이 문장과 앞에서부터 몇 글자 같은지 */
export function matchedLength(target: string, value: string): number {
  let n = 0
  while (n < target.length && n < value.length && target[n] === value[n]) n++
  return n
}

export function isComplete(target: string, value: string): boolean {
  return value === target
}

export function makeRecord(piece: Piece, ms: number, left: number): TypingRecord {
  if (left > 0) return { piece, ms: LIMIT_MS, left }
  return { piece, ms: Math.min(LIMIT_MS, Math.round(ms)), left: 0 }
}

/** 클수록 나쁜 기록 */
export function scoreOf(r: TypingRecord): number {
  return r.ms + r.left * LEFT_PENALTY_MS
}

export function secText(ms: number): string {
  return `${(ms / 1000).toFixed(2)}초`
}

export function recordText(r: TypingRecord): string {
  return r.left > 0 ? `40초 (${r.left}자 남음)` : secText(r.ms)
}

export function whyText(r: TypingRecord): string {
  return r.left > 0 ? '끝까지 못 씀' : `${secText(r.ms)}로 가장 느림`
}
