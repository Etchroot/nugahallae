import type { Piece } from '../../domain/pieces'
import type { Rng } from '../../domain/rng'

export const COUNT = 5
/** 틀렸을 때 더해지는 시간 */
export const WRONG_MS = 2000
/** 한 문제에 쓸 수 있는 시간(넘기면 틀린 것으로 본다) */
export const LIMIT_MS = 12000
export const MAX_DIGITS = 4

export type Kind = 'add' | 'sub' | 'mul'
const KINDS: readonly Kind[] = ['add', 'sub', 'mul']

export interface Problem {
  kind: Kind
  a: number
  b: number
  /** 화면에 보이는 식 (예: 47 + 38) */
  text: string
  answer: number
}

export interface MathRecord {
  piece: Piece
  ms: number
  wrong: number
}

const int = (lo: number, hi: number, rng: Rng) => lo + Math.min(hi - lo, Math.floor(rng() * (hi - lo + 1)))

// 사람마다 문제가 달라서 수 범위를 좁혀 쉬운 문제·어려운 문제의 차이를 줄인다
// (2 × 2, 15 − 12 같은 문제가 한 사람에게만 나오지 않게).
export function makeProblem(kind: Kind, rng: Rng): Problem {
  if (kind === 'mul') {
    const a = int(3, 9, rng)
    const b = int(3, 9, rng)
    return { kind, a, b, text: `${a} × ${b}`, answer: a * b }
  }
  if (kind === 'add') {
    const a = int(20, 89, rng)
    const b = int(20, 89, rng)
    return { kind, a, b, text: `${a} + ${b}`, answer: a + b }
  }
  // 뺄셈은 큰 수가 앞이고 답이 두 자리가 되게 한다
  const a = int(30, 99, rng)
  const b = int(10, a - 10, rng)
  return { kind, a, b, text: `${a} − ${b}`, answer: a - b }
}

/** 문제 종류 다섯 개: 세 종류가 적어도 한 번씩 나오고 순서는 섞는다 */
export function makeKinds(rng: Rng): Kind[] {
  const kinds: Kind[] = [...KINDS]
  while (kinds.length < COUNT) kinds.push(KINDS[int(0, KINDS.length - 1, rng)])
  for (let i = kinds.length - 1; i > 0; i--) {
    const j = int(0, i, rng)
    ;[kinds[i], kinds[j]] = [kinds[j], kinds[i]]
  }
  return kinds
}

/** 다섯 문제 한 벌 */
export function makeProblems(rng: Rng): Problem[] {
  return makeKinds(rng).map((k) => makeProblem(k, rng))
}

/**
 * 사람 수만큼의 문제 묶음. 앞사람 답을 베낄 수 없게 수는 사람마다 다르고,
 * 종류와 순서(덧셈·뺄셈·곱셈 구성)는 모두 같아 공정하다.
 */
export function makeProblemSets(rng: Rng, players: number): Problem[][] {
  const kinds = makeKinds(rng)
  return Array.from({ length: players }, () => kinds.map((k) => makeProblem(k, rng)))
}

/** 숫자판 입력: 숫자 하나를 붙인다(앞자리 0은 바꿔 쓰고, 자릿수 제한) */
export function pushDigit(input: string, digit: number): string {
  if (input === '0') return String(digit)
  if (input.length >= MAX_DIGITS) return input
  return input + String(digit)
}

export function makeRecord(piece: Piece, ms: number, wrong: number): MathRecord {
  return { piece, ms: Math.round(ms / 10) * 10, wrong }
}

const sec = (ms: number) => (ms / 1000).toFixed(2)

export function recordText(r: MathRecord): string {
  return r.wrong > 0 ? `${sec(r.ms)}초 (틀림 ${r.wrong})` : `${sec(r.ms)}초`
}

export function whyText(r: MathRecord): string {
  return `${sec(r.ms)}초, 가장 오래 걸림`
}
