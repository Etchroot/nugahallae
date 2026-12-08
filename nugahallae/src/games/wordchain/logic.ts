import type { Rng } from '../../domain/rng'

/** 시작 낱말: 끝 글자로 잇기 쉬운 것 */
export const STARTS: readonly string[] = [
  '사과',
  '기차',
  '나무',
  '바다',
  '가방',
  '학교',
  '우유',
  '시장',
  '고기',
  '자전거',
  '수박',
  '구두',
  '모자',
  '지구',
  '사자',
  '과자',
  '아기',
  '도시',
  '가수',
  '주사',
  '편지',
  '창고',
  '감자',
  '호수',
  '의사',
  '동화',
  '하마',
  '장미',
  '여우',
  '기도',
]

export const LIMIT_MS = 12000
export const MIN_LEN = 2
export const MAX_LEN = 6

const BASE = 0xac00
const LAST = 0xd7a3
const CHO_N = 2
const CHO_R = 5
const CHO_O = 11
// 모음 번호: ㅏ0 ㅐ1 ㅑ2 ㅒ3 ㅓ4 ㅔ5 ㅕ6 ㅖ7 ㅗ8 ㅘ9 ㅙ10 ㅚ11 ㅛ12 ㅜ13 ㅝ14 ㅞ15 ㅟ16 ㅠ17 ㅡ18 ㅢ19 ㅣ20
const N_TO_O = [6, 12, 17, 20]
const R_TO_O = [2, 6, 7, 12, 17, 20]
const R_TO_N = [0, 1, 8, 11, 13, 18]

/**
 * 두음법칙으로 바꿔 쓸 수 있는 글자(없으면 null). 받침은 그대로 둔다.
 * 녀→여, 뇨→요, 뉴→유, 니→이 / 랴→야, 려→여, 례→예, 료→요, 류→유, 리→이 / 라→나, 래→내, 로→노, 뢰→뇌, 루→누, 르→느
 */
export function dueum(ch: string): string | null {
  const code = ch.charCodeAt(0)
  if (ch.length !== 1 || code < BASE || code > LAST) return null
  const c = code - BASE
  const cho = Math.floor(c / 588)
  const jung = Math.floor((c % 588) / 28)
  const jong = c % 28
  let next = -1
  if (cho === CHO_N && N_TO_O.includes(jung)) next = CHO_O
  else if (cho === CHO_R && R_TO_O.includes(jung)) next = CHO_O
  else if (cho === CHO_R && R_TO_N.includes(jung)) next = CHO_N
  if (next < 0) return null
  return String.fromCharCode(BASE + next * 588 + jung * 28 + jong)
}

/** 앞 낱말의 끝 글자로 시작할 수 있는 글자들(끝 글자 + 두음법칙 글자) */
export function startsFor(prev: string): string[] {
  const last = prev[prev.length - 1]
  const alt = dueum(last)
  return alt ? [last, alt] : [last]
}

export function startHint(prev: string): string {
  return startsFor(prev)
    .map((c) => `'${c}'`)
    .join(' 또는 ')
}

export type Verdict = { ok: true; word: string } | { ok: false; reason: string }

/** 입력한 낱말이 조건에 맞는지. 실제로 있는 말인지는 보지 않는다(사람들이 판단) */
export function judgeWord(raw: string, prev: string, used: readonly string[]): Verdict {
  const word = raw.trim()
  if (!new RegExp(`^[가-힣]{${MIN_LEN},${MAX_LEN}}$`).test(word)) {
    return { ok: false, reason: `한글 ${MIN_LEN}~${MAX_LEN}글자로 입력` }
  }
  if (!startsFor(prev).includes(word[0])) {
    return { ok: false, reason: `${startHint(prev)} 글자로 시작하는 낱말만 가능` }
  }
  if (used.includes(word)) return { ok: false, reason: '이미 나온 말' }
  return { ok: true, word }
}

export function pickStart(rng: Rng): string {
  return STARTS[Math.min(STARTS.length - 1, Math.floor(rng() * STARTS.length))]
}
