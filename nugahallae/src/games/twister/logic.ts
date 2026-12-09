import type { Piece } from '../../domain/pieces'
import type { Rng } from '../../domain/rng'

/**
 * 사람마다 다른 문장을 주므로 길이를 맞춘다: 모두 19~24음절(띄어쓰기·문장 부호 제외).
 * 길이가 크게 다른 문장(13음절·40음절대)은 시간 비교가 불공평해 뺐다.
 */
export const SENTENCES: readonly string[] = [
  '저기 저 콩깍지는 깐 콩깍지인가 안 깐 콩깍지인가.',
  '저 분은 박 법학박사이고 이 분은 백 법학박사이다.',
  '중앙청 창살은 쌍창살이고 시청 창살은 외창살이다.',
  '상표 붙인 큰 깡통은 깐 깡통인가 안 깐 깡통인가.',
  '한영 양장점 옆 한양 양장점, 한양 양장점 옆 한영 양장점.',
  '귀돌이네 담 밑에서 귀뚜라미가 귀뚤뚤뚤 귀뚤뚤뚤.',
  '검찰청 쇠철창살은 새 쇠철창살이냐 헌 쇠철창살이냐.',
  '저기 가는 저 상 장사가 새 상 상 장사냐 헌 상 상 장사냐.',
  '도토리가 문을 도로록, 드르륵, 두루룩 열었는가.',
  '옆집 팥죽은 붉은 팥 팥죽이고 뒷집 콩죽은 검은 콩 콩죽이다.',
  '철수 책상 철 책상, 영희 책상 철 책상, 민수 책상 새 책상.',
  '칠월 칠일은 평창 친구 친정 칠순 잔칫날이라 한다.',
]

/** 음절 수(한글 글자만 센다) */
export function syllables(sentence: string): number {
  return Array.from(sentence).filter((ch) => ch >= '가' && ch <= '힣').length
}

/** 틀린 기록의 점수(어떤 성공 시간보다 나쁘다) */
export const WRONG_SCORE = 1000

export interface TwisterRecord {
  piece: Piece
  ok: boolean
  timeSec: number
}

/** 사람마다 서로 다른 문장 하나씩(겹치지 않게 섞어서 앞에서부터) */
export function pickSentences(rng: Rng, count: number): string[] {
  const pool = [...SENTENCES]
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.max(0, Math.floor(rng() * (i + 1))))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  return Array.from({ length: count }, (_, i) => pool[i % pool.length])
}

export function makeRecord(piece: Piece, ok: boolean, rawSec: number): TwisterRecord {
  return { piece, ok, timeSec: Math.round(rawSec * 100) / 100 }
}

export function scoreOf(r: TwisterRecord): number {
  return r.ok ? r.timeSec : WRONG_SCORE
}

export function recordText(r: TwisterRecord): string {
  return r.ok ? `${r.timeSec.toFixed(2)}초` : '틀림'
}

export function whyText(r: TwisterRecord): string {
  return r.ok ? `${r.timeSec.toFixed(2)}초로 가장 느림` : '틀리게 읽음'
}
