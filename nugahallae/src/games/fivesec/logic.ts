import type { Rng } from '../../domain/rng'

/** 주제: 화면에는 뒤에 '세 가지'를 붙여 보여 준다 */
export const TOPICS: readonly string[] = [
  '노란색 과일', '빨간색 과일', '바다에 사는 동물', '하늘을 나는 동물', '다리가 네 개인 동물',
  '동물원에 있는 동물', '농장에 사는 동물', '곤충', '새', '물고기',
  '채소', '과일', '꽃', '색깔', '빨간색 물건',
  '하얀색 음식', '초록색 채소', '아이스크림 맛', '라면에 넣는 것', '김밥에 들어가는 것',
  '떡볶이에 들어가는 것', '피자 토핑', '과자 이름', '음료수', '빵 종류',
  '국물 요리', '면 요리', '분식 메뉴', '중국집 메뉴', '편의점에서 파는 것',
  '아침에 먹는 음식', '매운 음식', '달콤한 간식', '차가운 음식', '구워 먹는 음식',
  '반찬', '주방 도구', '필기도구', '가방 속 물건', '화장실에 있는 물건',
  '거실에 있는 물건', '냉장고 속 음식', '교실에 있는 물건', '사무실에 있는 물건', '가전제품',
  '가구', '신발 종류', '옷 종류', '겨울에 입는 것', '여름 하면 떠오르는 것',
  '겨울 하면 떠오르는 것', '봄 하면 떠오르는 것', '비 오는 날 필요한 것', '바닷가에 가져갈 것', '여행 갈 때 챙기는 것',
  '캠핑에 필요한 것', '운동 종목', '공으로 하는 운동', '겨울 운동', '악기',
  '탈것', '바퀴 달린 것', '직업', '병원에 있는 것', '학교 과목',
  '나라 이름', '우리나라 도시', '명절', '놀이공원 놀이기구', '놀이터에 있는 것',
  '동화 제목', '만화 주인공', '노래 제목', '영화 제목', '가수 이름',
  '운동선수 이름', '세 글자 낱말', '동그란 물건', '네모난 물건', '뜨거운 것',
  '차가운 것', '무서운 것', '부드러운 것', '무거운 것', '반짝이는 것',
  '몸의 부위', '얼굴에 있는 것', '가족을 부르는 말', '기분을 나타내는 말', '인사말',
  '집안일', '주말에 하는 일', '아침에 하는 일', '자기 전에 하는 일', '생일 하면 떠오르는 것',
  '휴대폰으로 하는 일',
]

/** 실패를 이만큼 먼저 한 사람이 벌칙 */
export const MAX_MARKS = 2
/**
 * 바퀴 수 상한. 모두 계속 성공해도 여기서 끝난다(5초 2바퀴 · 4초 2바퀴 · 3초 2바퀴).
 * 10명이어도 60차례라 주제 96개가 되풀이되지 않는다.
 */
export const MAX_LAPS = 6

/** 제한 시간: 처음 5초, 세 바퀴째부터 4초, 다섯 바퀴째부터 3초. lap은 0부터 */
export function limitFor(lap: number): number {
  if (lap >= 4) return 3000
  if (lap >= 2) return 4000
  return 5000
}

export function lapOf(turns: number, players: number): number {
  return Math.floor(turns / players)
}

export function topicText(topic: string): string {
  return `${topic} 세 가지`
}

export function shuffle<T>(list: readonly T[], rng: Rng): T[] {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rng() * (i + 1)))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** 판정 결과를 반영한 실패 횟수. 성공이면 그대로 */
export function applyVerdict(marks: readonly number[], idx: number, success: boolean): number[] {
  return marks.map((m, i) => (i === idx && !success ? m + 1 : m))
}

/** 상한까지 돌았으면 실패가 가장 많은 사람이 벌칙. 동점이면 그중 rng로 고른다 */
export function pickByMarks(marks: readonly number[], rng: Rng): { idx: number; tie: boolean } {
  const top = Math.max(...marks)
  const tied = marks.map((m, i) => (m === top ? i : -1)).filter((i) => i >= 0)
  const k = Math.min(tied.length - 1, Math.floor(rng() * tied.length))
  return { idx: tied[k], tie: tied.length > 1 }
}

export function isOut(marks: readonly number[], idx: number): boolean {
  return marks[idx] >= MAX_MARKS
}
