import type { Piece } from '../../domain/pieces'
import type { Rng } from '../../domain/rng'

/** 첫 글자를 친 뒤로 이 시간이 지나면 끝난다 */
export const LIMIT_MS = 40000
/** 시간 안에 못 친 글자 하나가 기록에 더하는 시간 */
export const LEFT_PENALTY_MS = 100

/** 사람마다 다른 문장을 주므로 글자 수를 똑같이 맞춘다(띄어쓰기 포함) */
export const SENTENCE_LEN = 11

/** 모두 11자인 일상 문장(자판 누르는 횟수도 23~28번으로 비슷하다) */
export const SENTENCES: readonly string[] = [
  '오늘 점심 뭐 먹어요',
  '내일 일찍 일어날게요',
  '우산 꼭 챙겨 가세요',
  '창문 좀 열어 줄래요',
  '버스가 방금 떠났어요',
  '주말에 같이 걸을까요',
  '숙제는 벌써 끝냈어요',
  '고양이가 낮잠을 자요',
  '커피 한 잔 끓일게요',
  '책상 위도 꼭 닦아요',
  '밖에 눈이 많이 와요',
  '저녁엔 국수를 삶아요',
  '전화를 그만 잊었어요',
  '빨래를 널고 돌아와요',
  '약속 시간 꼭 지켜요',
  '여기 앉아도 괜찮아요',
  '계단을 천천히 걸어요',
  '오랜만에 얼굴 봤네요',
  '꽃병에 물을 갈았어요',
  '문을 살짝 닫아 줘요',
]

export interface TypingRecord {
  piece: Piece
  /** 첫 글자부터 다 칠 때까지. 못 쳤으면 LIMIT_MS */
  ms: number
  /** 못 친 글자 수(다 쳤으면 0) */
  left: number
}

/** 사람마다 서로 다른 문장 하나씩(글자 수는 모두 같다) */
export function pickSentences(rng: Rng, count: number): string[] {
  const pool = [...SENTENCES]
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.max(0, Math.floor(rng() * (i + 1))))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  return Array.from({ length: count }, (_, i) => pool[i % pool.length])
}

/**
 * 오타 표시 여부. 한글은 마지막 글자가 조합 중일 수 있어 그 앞 글자까지만 따진다.
 * 문장 길이만큼 다 쳤으면 마지막 글자도 따진다.
 */
export function hasTypo(target: string, value: string): boolean {
  const ok = matchedLength(target, value)
  if (ok >= value.length) return false
  return ok < value.length - 1 || value.length >= target.length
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
