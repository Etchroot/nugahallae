import type { Piece } from '../../domain/pieces'
import type { Rng } from '../../domain/rng'

export const PENALTY_MS = 1000
export const COUNT_STEP_MS = 700
export const SHAKE_MS = 200
export const PENALTY_FLASH_MS = 600
/** 문제 전환 직후 입력 무시 시간 */
export const INPUT_LOCK_MS = 120
export const QUESTION_COUNT = 10
/** 뜻과 색이 같은 문제의 비율 */
const SAME_RATE = 0.25

export interface InkColor {
  id: string
  name: string
  hex: string
}

/**
 * 색약을 고려해 초록은 뺀 4색. 답 버튼 배치 순서이기도 하다.
 * 노랑은 밝은 배경에서 보이게 하면 갈색이 되어 이름과 어긋나므로 검정을 쓰고,
 * 보라는 파랑과 헷갈리지 않게 붉은 쪽으로 옮겼다.
 */
export const COLORS: InkColor[] = [
  { id: 'red', name: '빨강', hex: '#F04452' },
  { id: 'blue', name: '파랑', hex: '#3182F6' },
  { id: 'black', name: '검정', hex: '#191F28' },
  { id: 'purple', name: '보라', hex: '#9C36B5' },
]

export interface Question {
  /** 화면에 쓰인 글자가 뜻하는 색 */
  word: string
  /** 글자를 칠한 실제 색(정답) */
  ink: string
}

const pick = (n: number, rng: Rng) => Math.min(n - 1, Math.floor(rng() * n))

export function makeQuestions(rng: Rng, count = QUESTION_COUNT): Question[] {
  const out: Question[] = []
  for (let i = 0; i < count; i++) {
    const same = rng() < SAME_RATE
    const word = COLORS[pick(COLORS.length, rng)]
    if (same) {
      out.push({ word: word.id, ink: word.id })
    } else {
      const others = COLORS.filter((c) => c.id !== word.id)
      out.push({ word: word.id, ink: others[pick(others.length, rng)].id })
    }
  }
  return out
}

/** 같은 문제 묶음을 순서만 바꾼다. 문제 구성이 같으니 난이도는 같고, 앞사람 답을 외워도 쓸 수 없다 */
export function shuffleQuestions(base: Question[], rng: Rng): Question[] {
  const out = [...base]
  for (let i = out.length - 1; i > 0; i--) {
    const j = pick(i + 1, rng)
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** 사람마다 쓸 문제 순서. 바로 앞사람과 똑같은 순서는 피한다 */
export function makeQuestionSets(people: number, rng: Rng, count = QUESTION_COUNT): Question[][] {
  const base = makeQuestions(rng, count)
  const key = (qs: Question[]) => qs.map((q) => q.word + q.ink).join(',')
  const sets: Question[][] = []
  for (let p = 0; p < people; p++) {
    let next = shuffleQuestions(base, rng)
    // 모두 같은 문제뿐이면 순서를 바꿔도 같으므로 몇 번만 다시 섞는다
    for (let k = 0; k < 5 && p > 0 && key(next) === key(sets[p - 1]); k++) next = shuffleQuestions(base, rng)
    sets.push(next)
  }
  return sets
}

export interface ColorRecord {
  piece: Piece
  ms: number
  k: number
}

export function makeRecord(piece: Piece, elapsedMs: number, mistakes: number): ColorRecord {
  return { piece, ms: Math.round(elapsedMs) + mistakes * PENALTY_MS, k: mistakes }
}

const secText = (ms: number) => `${(Math.round(ms / 10) / 100).toFixed(2)}초`

export function recordText(r: ColorRecord): string {
  return r.k > 0 ? `${secText(r.ms)} (실수 ${r.k})` : secText(r.ms)
}

export function whyText(r: ColorRecord): string {
  return `${secText(r.ms)}로 가장 느림`
}
