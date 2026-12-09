import type { Piece } from '../../domain/pieces'
import type { Rng } from '../../domain/rng'

export const ROUNDS = 5
/** 한 사람의 상한 시간 */
export const MAX_MS = 30000

export interface Statement {
  text: string
  /** true면 O가 정답 */
  answer: boolean
}

const O = (text: string): Statement => ({ text, answer: true })
const X = (text: string): Statement => ({ text, answer: false })

/** 시기에 따라 바뀌지 않는, 누구나 확인할 수 있는 사실만 넣는다 */
export const STATEMENTS: readonly Statement[] = [
  O('거미의 다리는 여덟 개다'),
  O('곤충의 다리는 여섯 개다'),
  O('일주일은 7일이다'),
  O('1시간은 60분이다'),
  O('삼각형의 세 각을 더하면 180도다'),
  O('정사각형의 네 변은 길이가 모두 같다'),
  O('지구는 태양 주위를 돈다'),
  O('달은 지구 주위를 돈다'),
  O('한글을 만든 임금은 세종대왕이다'),
  O('한라산은 제주도에 있다'),
  O('독도는 동해에 있다'),
  O('펭귄은 새다'),
  O('문어의 다리는 여덟 개다'),
  O('소금은 물에 녹는다'),
  O('자석은 철을 끌어당긴다'),
  O('얼음이 녹으면 물이 된다'),
  O('1킬로미터는 1000미터다'),
  O('2 곱하기 9는 18이다'),
  O('100의 절반은 50이다'),
  O('12월 다음 달은 1월이다'),
  O('추석에는 송편을 빚는 풍습이 있다'),
  O('된장은 콩으로 만든다'),
  O('정육면체의 면은 여섯 개다'),
  O('직각은 90도다'),
  O('홀수와 홀수를 더하면 짝수가 된다'),
  O('원에는 꼭짓점이 없다'),
  O('가을 다음 계절은 겨울이다'),
  O('물은 높은 곳에서 낮은 곳으로 흐른다'),
  O('지구는 달보다 크다'),
  O('병아리는 알에서 깨어난다'),
  O('나비는 애벌레 시절을 거친다'),
  O('서울은 대한민국의 수도다'),
  O('동쪽의 반대 방향은 서쪽이다'),
  X('태양은 서쪽에서 뜬다'),
  X('1분은 100초다'),
  X('거미는 곤충이다'),
  X('고래는 물고기다'),
  X('펭귄은 하늘을 날 수 있다'),
  X('달은 스스로 빛을 낸다'),
  X('하루는 20시간이다'),
  X('삼각형의 변은 네 개다'),
  X('1미터는 10센티미터다'),
  X('3 곱하기 3은 6이다'),
  X('이순신 장군이 한글을 만들었다'),
  X('백두산은 제주도에 있다'),
  X('금붕어는 허파로 숨을 쉰다'),
  X('지구는 네모난 모양이다'),
  X('얼음은 물에 가라앉는다'),
  X('2월은 31일까지 있다'),
  X('사각형의 꼭짓점은 세 개다'),
  X('박쥐는 새다'),
  X('추석은 음력 1월 1일이다'),
  X('애국가는 2절까지만 있다'),
  X('태극기에는 별이 그려져 있다'),
  X('1년은 열 달이다'),
  X('소금은 단맛이 난다'),
  X('자석은 나무를 끌어당긴다'),
  X('10 빼기 4는 5다'),
  X('짝수와 짝수를 더하면 홀수가 된다'),
  X('1킬로그램은 100그램이다'),
  X('토끼는 알을 낳는다'),
  X('뱀은 다리가 네 개다'),
  X('호랑이는 풀만 먹는 동물이다'),
  X('5는 짝수다'),
  X('봄 다음 계절은 겨울이다'),
  X('태양은 지구보다 작다'),
  X('0은 1보다 크다'),
]

export interface OxRecord {
  piece: Piece
  /** 맞힌 개수 */
  correct: number
  /** 걸린 시간(10ms 단위) */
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

/** 한 사람이 풀 문제 */
export function makeQuestions(rng: Rng, count = ROUNDS): Statement[] {
  return shuffled(STATEMENTS, rng).slice(0, count)
}

/**
 * 사람마다 다른 문제 묶음. 한 번 섞은 목록을 차례로 잘라 주므로 서로 겹치지 않는다
 * (앞사람이 푼 문제와 답을 봐도 쓸 수 없다). 문장이 모자라면 다시 섞어 잇는다.
 */
export function makeQuestionSets(players: number, rng: Rng, count = ROUNDS): Statement[][] {
  let pool = shuffled(STATEMENTS, rng)
  return Array.from({ length: players }, () => {
    if (pool.length < count) pool = shuffled(STATEMENTS, rng)
    const set = pool.slice(0, count)
    pool = pool.slice(count)
    return set
  })
}

export function makeRecord(piece: Piece, correct: number, ms: number): OxRecord {
  return { piece, correct, ms: Math.round(Math.min(MAX_MS, Math.max(0, ms)) / 10) * 10 }
}

/** 클수록 나쁘다: 틀린 개수가 먼저, 같으면 걸린 시간 */
export function scoreOf(r: OxRecord): number {
  return (ROUNDS - r.correct) * 1_000_000 + r.ms
}

export const sec = (ms: number) => (ms / 1000).toFixed(2)

export function recordText(r: OxRecord): string {
  return `${r.correct}개 맞힘 · ${sec(r.ms)}초`
}

/** 정답 수가 혼자 가장 적으면 그것이 이유, 같은 사람이 있으면 시간이 이유 */
export function whyText(r: OxRecord, all: readonly OxRecord[] = [r]): string {
  const same = all.filter((o) => o.correct === r.correct).length
  return same > 1 ? `정답 ${r.correct}개 동점, 가장 느림` : `정답 ${r.correct}개, 가장 적음`
}
