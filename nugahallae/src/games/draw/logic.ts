import type { Piece } from '../../domain/pieces'
import type { Rng } from '../../domain/rng'

/** 그리기 쉬운 사물, 동물, 음식 */
export const WORDS: readonly string[] = [
  '사과', '바나나', '포도', '수박', '딸기', '당근', '버섯', '옥수수', '아이스크림', '피자',
  '햄버거', '도넛', '케이크', '달걀프라이', '김밥', '라면', '사탕', '우유', '컵', '숟가락',
  '포크', '냄비', '주전자', '집', '문', '창문', '의자', '책상', '침대', '시계',
  '전구', '우산', '안경', '모자', '양말', '신발', '장갑', '가방', '열쇠', '가위',
  '연필', '책', '편지', '선물 상자', '풍선', '공', '자전거', '자동차', '버스', '기차',
  '배', '비행기', '로켓', '신호등', '해', '달', '별', '구름', '무지개', '번개',
  '눈사람', '나무', '꽃', '선인장', '산', '물고기', '고양이', '강아지', '토끼', '코끼리',
  '기린', '뱀', '거북이', '달팽이', '나비', '거미', '오리', '펭귄', '돼지', '문어',
  '고래', '닭', '텔레비전', '휴대폰', '카메라', '기타', '북', '왕관', '하트', '사다리',
  '텐트', '양초', '망치', '칫솔',
]

/** 한 사람이 쓸 수 있는 최대 시간. 넘기면 이 시간으로 기록한다 */
export const MAX_MS = 60000
/** 그림판 좌표계(가로 4 : 세로 3) */
export const VIEW_W = 400
export const VIEW_H = 300

export interface DrawRecord {
  piece: Piece
  ms: number
}

/** 사람마다 서로 다른 제시어를 하나씩 */
export function pickWords(count: number, rng: Rng): string[] {
  const pool = [...WORDS]
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rng() * (i + 1)))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  return pool.slice(0, count)
}

export function clampMs(ms: number): number {
  return Math.min(MAX_MS, Math.max(0, ms))
}

export function isTimeout(r: DrawRecord): boolean {
  return r.ms >= MAX_MS
}

function seconds(ms: number): string {
  return (ms / 1000).toFixed(1)
}

export function recordText(r: DrawRecord): string {
  return isTimeout(r) ? `${seconds(r.ms)}초 (시간 초과)` : `${seconds(r.ms)}초`
}

export function whyText(r: DrawRecord): string {
  return `${seconds(r.ms)}초로 가장 오래 걸림`
}

/** 화면 좌표를 그림판 좌표로 바꾼다(그림판 밖은 가장자리로) */
export function toView(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number },
): { x: number; y: number } {
  const fx = rect.width > 0 ? (clientX - rect.left) / rect.width : 0
  const fy = rect.height > 0 ? (clientY - rect.top) / rect.height : 0
  const clamp = (v: number) => Math.min(1, Math.max(0, v))
  return {
    x: Math.round(clamp(fx) * VIEW_W * 10) / 10,
    y: Math.round(clamp(fy) * VIEW_H * 10) / 10,
  }
}
