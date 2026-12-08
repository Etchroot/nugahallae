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

export function makeProblem(kind: Kind, rng: Rng): Problem {
  if (kind === 'mul') {
    const a = int(2, 9, rng)
    const b = int(2, 9, rng)
    return { kind, a, b, text: `${a} × ${b}`, answer: a * b }
  }
  const x = int(10, 99, rng)
  const y = int(10, 99, rng)
  if (kind === 'add') return { kind, a: x, b: y, text: `${x} + ${y}`, answer: x + y }
  // 뺄셈은 답이 0 이상이 되게 큰 수를 앞에 둔다
  const a = Math.max(x, y)
  const b = Math.min(x, y)
  return { kind, a, b, text: `${a} − ${b}`, answer: a - b }
}

/** 다섯 문제: 세 종류가 적어도 한 번씩 나오고 순서는 섞는다 */
export function makeProblems(rng: Rng): Problem[] {
  const kinds: Kind[] = [...KINDS]
  while (kinds.length < COUNT) kinds.push(KINDS[int(0, KINDS.length - 1, rng)])
  for (let i = kinds.length - 1; i > 0; i--) {
    const j = int(0, i, rng)
    ;[kinds[i], kinds[j]] = [kinds[j], kinds[i]]
  }
  return kinds.map((k) => makeProblem(k, rng))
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
