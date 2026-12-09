import type { Piece } from '../../domain/pieces'
import type { Rng } from '../../domain/rng'

/** 한 사람이 푸는 낱말 수(= LENGTHS의 길이) */
export const ROUNDS = 4
export const PENALTY_MS = 1000
/** 한 사람의 상한 시간 */
export const MAX_MS = 40000

/**
 * 누구나 아는 3~4글자 명사. 글자 순서를 바꿔 다른 낱말이 되는 것은 넣지 않는다.
 * 10명이 겹치지 않게 풀 수 있도록 세 글자 30개·네 글자 10개 이상을 둔다
 */
export const WORDS: readonly string[] = [
  '냉장고', '자전거', '무지개', '코끼리', '고양이', '강아지', '운동화', '도서관',
  '비행기', '지하철', '청소기', '세탁기', '선풍기', '컴퓨터', '우체국', '소방차',
  '경찰서', '놀이터', '수영장', '다람쥐', '호랑이', '거북이', '개구리', '잠자리',
  '신호등', '떡볶이', '비빔밥', '옥수수', '고구마', '토마토', '바나나', '손수건',
  '교과서', '피아노', '무궁화', '태극기', '숟가락', '젓가락', '오징어', '고등어',
  '미역국', '운동장', '축구공', '동물원',
  '해바라기', '미끄럼틀', '바이올린', '해수욕장', '휴대전화', '고속도로', '횡단보도',
  '고슴도치', '하모니카', '오토바이',
]

/** 한 사람이 푸는 낱말의 글자 수 구성. 모든 사람이 같다(공정) */
export const LENGTHS: readonly number[] = [3, 3, 3, 4]

export interface Puzzle {
  word: string
  /** 섞인 글자 타일 */
  tiles: string[]
}

export interface ScrambleRecord {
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

/** 낱말의 글자를 섞는다. 섞은 결과가 원래 낱말과 같으면 한 칸씩 돌려서 다르게 만든다 */
export function scramble(word: string, rng: Rng): string[] {
  let tiles = shuffled(Array.from(word), rng)
  for (let k = 0; k < tiles.length && tiles.join('') === word; k++) {
    tiles = [...tiles.slice(1), tiles[0]]
  }
  return tiles
}

/**
 * 사람 수만큼의 문제 묶음. 낱말은 사람끼리 겹치지 않게 나눠 주고(앞사람 답을 외워도 소용없게),
 * 글자 수 구성(LENGTHS)은 모두 같다. 낱말이 모자라면 그 글자 수만 다시 섞어 쓴다
 */
export function makePuzzleSets(rng: Rng, people: number): Puzzle[][] {
  const pool = new Map<number, string[]>()
  const draw = (len: number): string => {
    let list = pool.get(len)
    if (!list || list.length === 0) {
      list = shuffled(
        WORDS.filter((w) => Array.from(w).length === len),
        rng,
      )
      pool.set(len, list)
    }
    return list.pop() as string
  }
  return Array.from({ length: people }, () =>
    LENGTHS.map((len) => {
      const word = draw(len)
      return { word, tiles: scramble(word, rng) }
    }),
  )
}

/** 한 사람의 문제 */
export function makePuzzles(rng: Rng): Puzzle[] {
  return makePuzzleSets(rng, 1)[0]
}

/** 고른 타일 번호 순서대로 이어 붙인 글자 */
export function assemble(tiles: readonly string[], picked: readonly number[]): string {
  return picked.map((i) => tiles[i]).join('')
}

export function makeRecord(piece: Piece, ms: number): ScrambleRecord {
  return { piece, ms: Math.round(Math.min(MAX_MS, Math.max(0, ms)) / 10) * 10 }
}

export const sec = (ms: number) => (ms / 1000).toFixed(2)

export function recordText(r: ScrambleRecord): string {
  return `${sec(r.ms)}초`
}

export function whyText(r: ScrambleRecord): string {
  return `${sec(r.ms)}초로 가장 느림`
}
