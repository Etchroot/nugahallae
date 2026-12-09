import type { Rng } from '../../domain/rng'

/** 공개 화면을 먼저 보여 주는 시간(이후 알림 카드 + END_EFFECT_MS). 10명이어도 누가 어느 쪽인지 볼 만큼 둔다 */
export const REVEAL_MS = 1800

export type Side = 0 | 1

/** 가벼운 취향 질문만: [왼쪽, 오른쪽] */
export const QUESTIONS: readonly (readonly [string, string])[] = [
  ['여름', '겨울'],
  ['산', '바다'],
  ['짜장면', '짬뽕'],
  ['강아지', '고양이'],
  ['아침형', '저녁형'],
  ['물냉면', '비빔냉면'],
  ['찍어 먹기', '부어 먹기'],
  ['후라이드', '양념'],
  ['콜라', '사이다'],
  ['커피', '차'],
  ['밥', '빵'],
  ['라면', '우동'],
  ['김밥', '샌드위치'],
  ['피자', '햄버거'],
  ['딸기', '수박'],
  ['초콜릿', '사탕'],
  ['팥빙수', '아이스크림'],
  ['영화관', '집에서 영화'],
  ['책', '영화'],
  ['버스', '지하철'],
  ['비행기', '기차'],
  ['도시', '시골'],
  ['비 오는 날', '눈 오는 날'],
  ['봄', '가을'],
  ['아침 샤워', '저녁 샤워'],
  ['문자', '전화'],
  ['계획 여행', '즉흥 여행'],
  ['창가 자리', '통로 자리'],
  ['단 것', '짠 것'],
  ['뜨거운 음료', '차가운 음료'],
  ['운동화', '슬리퍼'],
  ['노래 듣기', '노래 부르기'],
  ['놀이공원', '수족관'],
  ['해돋이', '노을'],
  ['달', '별'],
  ['삶은 달걀', '달걀 프라이'],
  ['감자튀김', '치즈스틱'],
  ['걷기', '자전거'],
  ['종이책', '전자책'],
  ['축구', '농구'],
  ['떡볶이', '순대'],
  ['이불 속', '이불 밖'],
  ['계단', '엘리베이터'],
  ['국물 있는 면', '비빔면'],
]

/** 아직 안 나온 질문 번호 하나. 다 나왔으면 전체에서 다시 고른다. */
export function drawQuestion(rng: Rng, used: number[], total = QUESTIONS.length): number {
  const left: number[] = []
  for (let i = 0; i < total; i++) if (!used.includes(i)) left.push(i)
  const pool = left.length > 0 ? left : Array.from({ length: total }, (_, i) => i)
  return pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))]
}

export type RoundResult =
  /** 같은 수이거나 모두 한쪽: 그대로 다시 */
  | { kind: 'again'; reason: 'even' | 'oneSide' }
  /** 적은 쪽이 한 명: 그 사람이 벌칙 */
  | { kind: 'lose'; loser: number; side: Side }
  /** 적은 쪽 사람들만 남는다 */
  | { kind: 'narrow'; alive: number[]; side: Side }

/** alive[i]번 사람이 picks[i]를 골랐다. */
export function resolveRound(alive: number[], picks: Side[]): RoundResult {
  const zero = alive.filter((_, i) => picks[i] === 0)
  const one = alive.filter((_, i) => picks[i] === 1)
  if (zero.length === 0 || one.length === 0) return { kind: 'again', reason: 'oneSide' }
  if (zero.length === one.length) return { kind: 'again', reason: 'even' }
  const side: Side = zero.length < one.length ? 0 : 1
  const few = side === 0 ? zero : one
  if (few.length === 1) return { kind: 'lose', loser: few[0], side }
  return { kind: 'narrow', alive: few, side }
}

/** 마지막 판: 카드 2장 중 벌칙이 숨은 자리 */
export function trapCard(rng: Rng): Side {
  return rng() < 0.5 ? 0 : 1
}

/** 마지막 판: 앞 차례(picker)가 card를 골랐을 때의 벌칙자 */
export function finalLoser(picker: number, other: number, card: Side, trap: Side): number {
  return card === trap ? picker : other
}
