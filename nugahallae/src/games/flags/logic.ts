import type { Piece } from '../../domain/pieces'
import type { Rng } from '../../domain/rng'

export const QUESTION_COUNT = 10
export const PENALTY_MS = 1000
export const LIMIT_MS = 30000
/** 문제가 바뀐 직후의 연타는 무시한다 */
export const INPUT_LOCK_MS = 150
/** 시간 안에 못 푼 문제 하나가 기록에 더하는 시간 */
export const LEFT_PENALTY_MS = 1000

export type Flag = 'blue' | 'white'
export type Answer = 'blueUp' | 'blueDown' | 'whiteUp' | 'whiteDown' | 'stay'

/** 깃발이 올라가 있으면 true */
export interface FlagState {
  blue: boolean
  white: boolean
}

export interface Question {
  text: string
  answer: Answer
  /** 이 문제를 풀기 전의 깃발 */
  before: FlagState
  /** 맞게 푼 뒤의 깃발 */
  after: FlagState
}

export interface FlagsRecord {
  piece: Piece
  /** 걸린 시간 + 틀린 횟수 × 1초. 못 풀었으면 LIMIT_MS */
  ms: number
  mistakes: number
  /** 못 푼 문제 수 */
  left: number
}

export const ANSWERS: readonly { id: Answer; label: string }[] = [
  { id: 'blueUp', label: '청기 올려' },
  { id: 'whiteUp', label: '백기 올려' },
  { id: 'blueDown', label: '청기 내려' },
  { id: 'whiteDown', label: '백기 내려' },
  { id: 'stay', label: '가만히' },
]

export const START_STATE: FlagState = { blue: false, white: false }

const nameOf = (f: Flag) => (f === 'blue' ? '청기' : '백기')
const doText = (up: boolean) => (up ? '올려' : '내려')
const dontText = (up: boolean) => (up ? '올리지 마' : '내리지 마')
const dontAndText = (up: boolean) => (up ? '올리지 말고' : '내리지 말고')
const answerOf = (f: Flag, up: boolean): Answer => `${f}${up ? 'Up' : 'Down'}` as Answer

export function applyAnswer(state: FlagState, answer: Answer): FlagState {
  switch (answer) {
    case 'blueUp':
      return { ...state, blue: true }
    case 'blueDown':
      return { ...state, blue: false }
    case 'whiteUp':
      return { ...state, white: true }
    case 'whiteDown':
      return { ...state, white: false }
    default:
      return state
  }
}

/**
 * 10문제의 바탕. 판마다 한 번 만들고, 사람마다 remix로 순서와 깃발을 새로 뽑는다.
 * - "청기 올려": 그대로 한다(늘 지금과 반대로 움직이는 명령만 나온다)
 * - "백기 올리지 마": 아무것도 하지 않는다 → 가만히
 * - "청기 내리지 말고 백기 올려": 뒤쪽만 한다
 * 가만히가 두 번 이어지지는 않는다.
 */
export function makeQuestions(rng: Rng): Question[] {
  const out: Question[] = []
  let state = START_STATE
  for (let i = 0; i < QUESTION_COUNT; i++) {
    const kind = rng()
    const flag: Flag = rng() < 0.5 ? 'blue' : 'white'
    const other: Flag = flag === 'blue' ? 'white' : 'blue'
    const fakeUp = rng() < 0.5
    const prevStay = i > 0 && out[i - 1].answer === 'stay'
    let text: string
    let answer: Answer
    if (kind >= 0.75 && !prevStay) {
      text = `${nameOf(flag)} ${dontText(fakeUp)}`
      answer = 'stay'
    } else {
      const up = !state[flag]
      answer = answerOf(flag, up)
      text =
        kind >= 0.4 && kind < 0.75
          ? `${nameOf(other)} ${dontAndText(fakeUp)} ${nameOf(flag)} ${doText(up)}`
          : `${nameOf(flag)} ${doText(up)}`
    }
    const after = applyAnswer(state, answer)
    out.push({ text, answer, before: state, after })
    state = after
  }
  return out
}

export type Kind = 'simple' | 'compound' | 'stay'

export function kindOf(q: Question): Kind {
  if (q.answer === 'stay') return 'stay'
  return q.text.includes('말고') ? 'compound' : 'simple'
}

const hasStayPair = (kinds: Kind[]) => kinds.some((k, i) => i > 0 && k === 'stay' && kinds[i - 1] === 'stay')

/**
 * 사람마다 새 문제: 바탕 문제의 종류 구성(그대로·말고·가만히 개수)은 그대로 두고
 * 나오는 순서와 깃발만 새로 뽑는다. 앞사람을 봐도 가만히가 나오는 자리를 알 수 없고 난이도는 같다.
 */
export function remix(base: Question[], rng: Rng): Question[] {
  const original = base.map(kindOf)
  let kinds = original
  // 가만히가 이어지지 않는 순서가 나올 때까지 섞는다. 끝내 안 나오면 바탕 순서를 쓴다
  for (let attempt = 0; attempt < 30; attempt++) {
    const mixed = [...original]
    for (let i = mixed.length - 1; i > 0; i--) {
      const j = Math.min(i, Math.floor(rng() * (i + 1)))
      ;[mixed[i], mixed[j]] = [mixed[j], mixed[i]]
    }
    if (!hasStayPair(mixed)) {
      kinds = mixed
      break
    }
  }
  const out: Question[] = []
  let state = START_STATE
  for (const kind of kinds) {
    const flag: Flag = rng() < 0.5 ? 'blue' : 'white'
    const other: Flag = flag === 'blue' ? 'white' : 'blue'
    const fakeUp = rng() < 0.5
    let text: string
    let answer: Answer
    if (kind === 'stay') {
      text = `${nameOf(flag)} ${dontText(fakeUp)}`
      answer = 'stay'
    } else {
      const up = !state[flag]
      answer = answerOf(flag, up)
      text =
        kind === 'compound'
          ? `${nameOf(other)} ${dontAndText(fakeUp)} ${nameOf(flag)} ${doText(up)}`
          : `${nameOf(flag)} ${doText(up)}`
    }
    const after = applyAnswer(state, answer)
    out.push({ text, answer, before: state, after })
    state = after
  }
  return out
}

export function makeRecord(piece: Piece, elapsedMs: number, mistakes: number, left: number): FlagsRecord {
  if (left > 0) return { piece, ms: LIMIT_MS, mistakes, left }
  return { piece, ms: Math.round(elapsedMs) + mistakes * PENALTY_MS, mistakes, left: 0 }
}

/** 클수록 나쁜 기록 */
export function scoreOf(r: FlagsRecord): number {
  return r.ms + r.left * LEFT_PENALTY_MS
}

export function secText(ms: number): string {
  return `${(ms / 1000).toFixed(2)}초`
}

export function recordText(r: FlagsRecord): string {
  if (r.left > 0) return `30초 (${r.left}문제 남음)`
  return r.mistakes > 0 ? `${secText(r.ms)} (실수 ${r.mistakes}번 +${r.mistakes}초)` : secText(r.ms)
}

export function whyText(r: FlagsRecord): string {
  return r.left > 0 ? '끝까지 못 풂' : `${secText(r.ms)}로 가장 느림`
}
