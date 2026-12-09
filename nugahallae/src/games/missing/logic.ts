import type { Piece } from '../../domain/pieces'
import type { Rng } from '../../domain/rng'

/** 그림 후보(참가자 동물과 헷갈리지 않게 음식·사물만) */
export const POOL = [
  '🍎', '🍌', '🍇', '🍓', '🍉', '🍑', '🥕', '🌽', '🍞', '🧀', '🍩', '🍪',
  '⚽', '🎈', '🔑', '🌂', '🎁', '📚', '🧦', '👓', '⏰', '🚗', '🚲', '🎸',
] as const

export const QUESTIONS = 5
export const SHOWN = 6
export const OPTIONS = 4
/** 처음 그림을 보여 주는 시간 */
export const SHOW_MS = 2000
/** 틀렸을 때 더해지는 시간 */
export const WRONG_MS = 2000
/** 한 문제에서 답을 고를 수 있는 시간(넘기면 틀린 것으로 본다) */
export const LIMIT_MS = 8000

export interface MissingQuestion {
  /** 처음 보여 주는 그림 6개 */
  shown: string[]
  /** 사라지는 그림 */
  gone: string
  /** 하나가 빠지고 자리가 섞인 5개 */
  after: string[]
  /** 보기 4개(정답 1 + 처음에 없던 그림 3) */
  options: string[]
}

export interface MissingRecord {
  piece: Piece
  ms: number
  wrong: number
}

function shuffled<T>(list: readonly T[], rng: Rng): T[] {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rng() * (i + 1)))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export function makeQuestion(rng: Rng): MissingQuestion {
  const pool = shuffled(POOL, rng)
  const shown = pool.slice(0, SHOWN)
  const gone = shown[Math.min(SHOWN - 1, Math.floor(rng() * SHOWN))]
  const after = shuffled(shown.filter((e) => e !== gone), rng)
  // 오답 보기는 처음부터 없던 그림에서 고른다(남아 있는 그림이면 바로 지워져 버린다)
  const options = shuffled([gone, ...pool.slice(SHOWN, SHOWN + OPTIONS - 1)], rng)
  return { shown, gone, after, options }
}

export function makeQuestions(rng: Rng): MissingQuestion[] {
  return Array.from({ length: QUESTIONS }, () => makeQuestion(rng))
}

/** 사람 수만큼의 문제 묶음: 앞사람 답을 베낄 수 없게 사람마다 새로 만든다(문제 수·그림 수·보기 수는 같다) */
export function makeQuestionSets(rng: Rng, players: number): MissingQuestion[][] {
  return Array.from({ length: players }, () => makeQuestions(rng))
}

export function makeRecord(piece: Piece, ms: number, wrong: number): MissingRecord {
  return { piece, ms: Math.round(ms / 10) * 10, wrong }
}

const sec = (ms: number) => (ms / 1000).toFixed(2)

export function recordText(r: MissingRecord): string {
  return r.wrong > 0 ? `${sec(r.ms)}초 (틀림 ${r.wrong})` : `${sec(r.ms)}초`
}

export function whyText(r: MissingRecord): string {
  return `${sec(r.ms)}초, 가장 오래 걸림`
}
