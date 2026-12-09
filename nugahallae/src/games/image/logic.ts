import type { Rng } from '../../domain/rng'

/** 이 인원부터 득표 표를 두 줄로 나눠 한 화면에 담는다(한 줄 46px, 10명이면 5줄) */
export const DENSE_FROM = 6

/** 가볍고 웃긴 질문만. "…사람" 으로 끝난다. */
export const QUESTIONS: readonly string[] = [
  '약속에 가장 늦을 것 같은 사람',
  '무인도에서 가장 오래 살아남을 것 같은 사람',
  '길을 가장 잘 잃을 것 같은 사람',
  '알람을 열 개 맞춰도 못 일어날 것 같은 사람',
  '놀이공원에서 가장 신나할 것 같은 사람',
  '무서운 영화를 보다가 가장 크게 소리 지를 것 같은 사람',
  '좀비가 나타나면 가장 먼저 도망갈 것 같은 사람',
  '여행 계획을 분 단위로 짤 것 같은 사람',
  '여행 가방을 가장 크게 쌀 것 같은 사람',
  '휴대폰 배터리가 늘 한 자릿수일 것 같은 사람',
  '메뉴를 가장 오래 고민할 것 같은 사람',
  '편의점 새 상품을 가장 먼저 먹어 볼 것 같은 사람',
  '매운 음식을 가장 잘 먹을 것 같은 사람',
  '라면을 가장 맛있게 끓일 것 같은 사람',
  '냉장고에 오래된 반찬이 가장 많을 것 같은 사람',
  '방 청소를 가장 오래 미룰 것 같은 사람',
  '택배 상자를 가장 오래 쌓아 둘 것 같은 사람',
  '단체 대화방에서 답장이 가장 느릴 것 같은 사람',
  '이모티콘을 가장 많이 쓸 것 같은 사람',
  '노래방에서 마이크를 놓지 않을 것 같은 사람',
  '춤을 추면 가장 웃길 것 같은 사람',
  '혼잣말을 가장 많이 할 것 같은 사람',
  '간식을 가방에 가장 많이 넣고 다닐 것 같은 사람',
  '영화를 보다가 가장 먼저 잠들 것 같은 사람',
  '드라마 결말을 가장 먼저 말해 버릴 것 같은 사람',
  '깜짝 파티 준비를 가장 먼저 들킬 것 같은 사람',
  '우산을 가장 자주 잃어버릴 것 같은 사람',
  '버스에서 졸다가 종점까지 갈 것 같은 사람',
  '새벽까지 게임을 할 것 같은 사람',
  '동물과 가장 빨리 친해질 것 같은 사람',
  '처음 본 사람과 가장 빨리 친해질 것 같은 사람',
  '외계인을 만나면 먼저 인사할 것 같은 사람',
  '타임머신이 생기면 가장 먼저 탈 것 같은 사람',
  '초능력이 생기면 가장 엉뚱하게 쓸 것 같은 사람',
  '퀴즈 프로그램에 나가면 우승할 것 같은 사람',
  '요리 대회에 나가면 주방을 가장 어지를 것 같은 사람',
  '캠핑에서 불을 가장 잘 피울 것 같은 사람',
  '벌레가 나오면 가장 크게 놀랄 것 같은 사람',
  '귀신의 집에 가장 먼저 들어갈 것 같은 사람',
  '아침밥을 절대 거르지 않을 것 같은 사람',
  '사진을 가장 많이 찍을 것 같은 사람',
  '길고양이를 보면 그냥 못 지나칠 것 같은 사람',
  '눈이 오면 가장 먼저 뛰어나갈 것 같은 사람',
  '비 오는 날 집에서 안 나올 것 같은 사람',
  '새해 계획을 사흘 만에 잊을 것 같은 사람',
  '옛날 노래를 가장 많이 알 것 같은 사람',
  '보드게임 규칙을 가장 꼼꼼히 따질 것 같은 사람',
  '영화관에서 팝콘을 시작 전에 다 먹을 것 같은 사람',
  '자기 전에 휴대폰을 가장 오래 볼 것 같은 사람',
  '웃음을 가장 못 참을 것 같은 사람',
  '하품이 가장 잘 옮을 것 같은 사람',
  '한겨울에도 아이스크림을 먹을 것 같은 사람',
  '로봇 청소기에 이름을 붙여 줄 것 같은 사람',
  '화분을 가장 잘 키울 것 같은 사람',
]

function randIndex(length: number, rng: Rng): number {
  return Math.min(length - 1, Math.floor(rng() * length))
}

/** 질문 번호 하나. exclude(지금 질문)와 다른 것을 고른다. */
export function pickQuestion(rng: Rng, exclude: number | null = null, total = QUESTIONS.length): number {
  if (exclude === null || total < 2) return randIndex(total, rng)
  const k = randIndex(total - 1, rng)
  return k >= exclude ? k + 1 : k
}

/** votes[i] = i번째 사람이 지목한 사람의 자리. 사람별 득표수를 센다. */
export function tally(votes: number[], n: number): number[] {
  const counts = Array.from({ length: n }, () => 0)
  for (const v of votes) counts[v] += 1
  return counts
}

export interface ImageResult {
  loser: number
  /** 최다 득표자들(2명 이상이면 동점) */
  top: number[]
}

/** 가장 많이 지목된 사람. 동점이면 그중 rng로 한 명. */
export function judgeImage(counts: number[], rng: Rng): ImageResult {
  const max = Math.max(...counts)
  const top = counts.flatMap((c, i) => (c === max ? [i] : []))
  return { loser: top[randIndex(top.length, rng)], top }
}
