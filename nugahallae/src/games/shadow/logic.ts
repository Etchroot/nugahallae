import type { Piece } from '../../domain/pieces'
import type { Rng } from '../../domain/rng'

export const ROUNDS = 6
export const CHOICES = 4
export const PENALTY_MS = 2000
/** 한 사람의 상한 시간(정답을 보여 주는 시간은 빼고 잰다) */
export const MAX_MS = 30000

export interface Item {
  emoji: string
  name: string
}

const group = (...pairs: [string, string][]): Item[] => pairs.map(([emoji, name]) => ({ emoji, name }))

/**
 * 모양이 비슷한 것끼리 묶은 그림 목록. 오답 보기는 같은 묶음에서 먼저 고른다.
 * 윤곽이 똑같아 그림자로는 가릴 수 없는 것(공 종류, 색만 다른 차)은 넣지 않는다. 사람 얼굴·국기도 없다.
 */
export const GROUPS: readonly (readonly Item[])[] = [
  group(['🍎', '사과'], ['🍐', '배'], ['🍋', '레몬'], ['🍓', '딸기'], ['🍇', '포도'], ['🍒', '체리'], ['🍍', '파인애플'], ['🍉', '수박']),
  group(['🍌', '바나나'], ['🥕', '당근'], ['🌽', '옥수수'], ['🍆', '가지'], ['🌶️', '고추'], ['🥒', '오이'], ['🍄', '버섯'], ['🥦', '브로콜리']),
  group(['🍕', '피자'], ['🍩', '도넛'], ['🍔', '햄버거'], ['🍦', '아이스크림'], ['🍭', '막대사탕'], ['🍰', '케이크'], ['🥐', '크루아상'], ['🍙', '주먹밥']),
  group(['🚗', '자동차'], ['🚌', '버스'], ['🚚', '트럭'], ['🚜', '트랙터'], ['🚲', '자전거'], ['🛵', '스쿠터'], ['🚂', '기관차'], ['🛴', '킥보드']),
  group(['✈️', '비행기'], ['🚀', '로켓'], ['🚁', '헬리콥터'], ['⛵', '돛단배'], ['🚢', '여객선'], ['🛶', '카누'], ['🛸', '비행접시']),
  group(['🔨', '망치'], ['🔧', '스패너'], ['✂️', '가위'], ['🔑', '열쇠'], ['🥄', '숟가락'], ['🍴', '포크와 나이프'], ['🔦', '손전등'], ['🔍', '돋보기']),
  group(['☂️', '우산'], ['💡', '전구'], ['🔔', '종'], ['⏰', '자명종'], ['🎸', '기타'], ['🎻', '바이올린'], ['🎺', '트럼펫'], ['👓', '안경'], ['👟', '운동화'], ['🎩', '모자'], ['🧦', '양말'], ['👜', '손가방']),
]

export const ITEMS: readonly Item[] = GROUPS.flat()

export interface Question {
  emoji: string
  name: string
  /** 보기 4개(한글 이름) */
  options: string[]
}

export interface ShadowRecord {
  piece: Piece
  /** 걸린 시간(벌점 포함, 10ms 단위) */
  ms: number
}

export function shuffled<T>(list: readonly T[], rng: Rng): T[] {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.max(0, Math.floor(rng() * (i + 1))))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** 오답 보기 3개: 같은 묶음에서 2개, 나머지 1개는 다른 묶음에서 */
function distractors(item: Item, rng: Rng): string[] {
  const own = GROUPS.find((g) => g.some((x) => x.name === item.name)) ?? []
  const near = shuffled(
    own.filter((x) => x.name !== item.name),
    rng,
  ).slice(0, CHOICES - 2)
  const far = shuffled(
    ITEMS.filter((x) => !own.includes(x)),
    rng,
  ).slice(0, CHOICES - 1 - near.length)
  return [...near, ...far].map((x) => x.name)
}

/**
 * 사람 수만큼의 문제 묶음. 그림을 한 벌에서 차례로 나눠 줘서 사람끼리 겹치지 않는다
 * (앞사람 답을 봐도 소용없게). 그림이 모자라면(10명 × 6문제 > 59개) 다시 섞어 이어 쓴다
 */
export function makeQuestionSets(rng: Rng, people: number, count = ROUNDS): Question[][] {
  let deck: Item[] = []
  return Array.from({ length: people }, () => {
    const mine: Item[] = []
    while (mine.length < count) {
      if (deck.length === 0) deck = shuffled(ITEMS, rng)
      const item = deck.shift() as Item
      if (!mine.some((x) => x.name === item.name)) mine.push(item)
    }
    return mine.map((item) => ({
      emoji: item.emoji,
      name: item.name,
      options: shuffled([item.name, ...distractors(item, rng)], rng),
    }))
  })
}

/** 한 사람의 문제 */
export function makeQuestions(rng: Rng, count = ROUNDS): Question[] {
  return makeQuestionSets(rng, 1, count)[0]
}

export function makeRecord(piece: Piece, ms: number): ShadowRecord {
  return { piece, ms: Math.round(Math.min(MAX_MS, Math.max(0, ms)) / 10) * 10 }
}

export const sec = (ms: number) => (ms / 1000).toFixed(2)

export function recordText(r: ShadowRecord): string {
  return `${sec(r.ms)}초`
}

export function whyText(r: ShadowRecord): string {
  return `${sec(r.ms)}초로 가장 느림`
}
