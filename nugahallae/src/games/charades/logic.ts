import type { Piece } from '../../domain/pieces'
import type { Rng } from '../../domain/rng'

/** 누구나 아는 제시어: 동물, 운동, 직업, 동작 */
export const WORDS: readonly string[] = [
  // 동물
  '강아지', '고양이', '토끼', '코끼리', '원숭이', '기린', '펭귄', '캥거루', '악어', '뱀',
  '개구리', '닭', '오리', '곰', '사자', '호랑이', '고릴라', '거북이', '물고기', '독수리',
  '나비', '모기', '꽃게', '문어', '말',
  // 운동
  '축구', '농구', '야구', '배구', '수영', '탁구', '테니스', '골프', '볼링', '권투',
  '태권도', '스키', '줄넘기', '역도', '양궁', '펜싱', '씨름', '달리기', '배드민턴', '스케이트',
  '요가', '등산', '낚시', '승마', '체조',
  // 직업
  '의사', '요리사', '경찰', '소방관', '선생님', '가수', '화가', '미용사', '사진사', '운전기사',
  '농부', '어부', '군인', '지휘자', '택배 기사', '치과 의사', '아나운서', '모델', '심판', '댄서',
  // 동작
  '양치질', '세수', '샤워', '머리 감기', '설거지', '빨래 널기', '청소기 돌리기', '운전', '전화 받기', '사진 찍기',
  '박수', '하품', '재채기', '윙크', '낮잠', '달걀 깨기', '라면 먹기', '우산 쓰기', '화장', '면도',
  '줄다리기', '팔씨름', '악수', '눈싸움', '그네 타기', '자전거 타기', '피아노 치기', '기타 치기', '드럼 치기', '바이올린 켜기',
  '풍선 불기', '연날리기', '망치질', '톱질', '뜨개질', '다림질', '비행기', '로봇', '좀비', '허수아비',
]

export const ROUND_MS = 30000
/** 제시어가 바뀐 직후 버튼 잠금(연타로 제시어가 여러 개 넘어가지 않게) */
export const SWAP_LOCK_MS = 500

export interface CharadesRecord {
  piece: Piece
  score: number
}

export function shuffle<T>(list: readonly T[], rng: Rng): T[] {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rng() * (i + 1)))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** 섞은 목록을 모두 이어서 쓴다. 다 쓰면 처음으로 돌아간다 */
export function wordAt(deck: readonly string[], cursor: number): string {
  return deck[cursor % deck.length]
}

export function recordText(r: CharadesRecord): string {
  return `${r.score}개`
}

export function whyText(r: CharadesRecord): string {
  return `${r.score}개로 가장 적게 맞힘`
}
