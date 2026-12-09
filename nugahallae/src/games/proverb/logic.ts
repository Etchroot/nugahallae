import type { Piece } from '../../domain/pieces'
import type { Rng } from '../../domain/rng'

export const ROUNDS = 5
export const CHOICES = 4
export const PENALTY_MS = 2000
/** 한 사람의 상한 시간 */
export const MAX_MS = 30000

/** [앞부분, 뒷부분]. 앞부분만 보고 뒷부분이 하나로 정해지는 것만 넣는다 */
export const PROVERBS: readonly (readonly [string, string])[] = [
  ['가는 말이 고와야', '오는 말이 곱다'],
  ['낮말은 새가 듣고', '밤말은 쥐가 듣는다'],
  ['소 잃고', '외양간 고친다'],
  ['원숭이도', '나무에서 떨어진다'],
  ['호랑이도 제 말 하면', '온다'],
  ['백지장도', '맞들면 낫다'],
  ['돌다리도', '두들겨 보고 건너라'],
  ['아니 땐 굴뚝에', '연기 날까'],
  ['윗물이 맑아야', '아랫물이 맑다'],
  ['콩 심은 데 콩 나고', '팥 심은 데 팥 난다'],
  ['고래 싸움에', '새우 등 터진다'],
  ['세 살 버릇', '여든까지 간다'],
  ['천 리 길도', '한 걸음부터'],
  ['티끌 모아', '태산'],
  ['하늘이 무너져도', '솟아날 구멍이 있다'],
  ['발 없는 말이', '천 리 간다'],
  ['우물 안', '개구리'],
  ['등잔 밑이', '어둡다'],
  ['바늘 도둑이', '소도둑 된다'],
  ['사공이 많으면', '배가 산으로 간다'],
  ['쇠뿔도', '단김에 빼라'],
  ['서당 개 삼 년이면', '풍월을 읊는다'],
  ['닭 쫓던 개', '지붕 쳐다본다'],
  ['까마귀 날자', '배 떨어진다'],
  ['개구리 올챙이 적', '생각 못 한다'],
  ['구슬이 서 말이라도', '꿰어야 보배'],
  ['금강산도', '식후경'],
  ['꿩 먹고', '알 먹는다'],
  ['누워서', '떡 먹기'],
  ['믿는 도끼에', '발등 찍힌다'],
  ['벼는 익을수록', '고개를 숙인다'],
  ['빈 수레가', '요란하다'],
  ['열 번 찍어', '안 넘어가는 나무 없다'],
  ['지렁이도', '밟으면 꿈틀한다'],
  ['하룻강아지', '범 무서운 줄 모른다'],
  ['가랑비에', '옷 젖는 줄 모른다'],
  ['고생 끝에', '낙이 온다'],
  ['공든 탑이', '무너지랴'],
  ['낫 놓고', '기역 자도 모른다'],
  ['목마른 놈이', '우물 판다'],
  ['무소식이', '희소식'],
  ['뛰는 놈 위에', '나는 놈 있다'],
  ['병 주고', '약 준다'],
  ['수박', '겉 핥기'],
  ['울며', '겨자 먹기'],
  ['작은 고추가', '더 맵다'],
  ['될성부른 나무는', '떡잎부터 알아본다'],
  ['가재는', '게 편'],
  ['같은 값이면', '다홍치마'],
  ['배보다', '배꼽이 더 크다'],
  ['급할수록', '돌아가라'],
  ['하늘의', '별 따기'],
]

export interface Question {
  front: string
  back: string
  /** 보기 4개(정답 1 + 다른 속담의 뒷부분 3) */
  options: string[]
}

export interface ProverbRecord {
  piece: Piece
  /** 걸린 시간(벌점 포함, 10ms 단위) */
  ms: number
  /** 틀린 횟수 */
  wrong: number
}

export function shuffled<T>(list: readonly T[], rng: Rng): T[] {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.max(0, Math.floor(rng() * (i + 1))))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function toQuestion([front, back]: readonly [string, string], rng: Rng): Question {
  const others = shuffled(
    PROVERBS.filter((p) => p[1] !== back).map((p) => p[1]),
    rng,
  ).slice(0, CHOICES - 1)
  return { front, back, options: shuffled([back, ...others], rng) }
}

/** 한 사람이 풀 문제 */
export function makeQuestions(rng: Rng, count = ROUNDS): Question[] {
  return shuffled(PROVERBS, rng)
    .slice(0, count)
    .map((p) => toQuestion(p, rng))
}

/**
 * 사람마다 다른 문제 묶음. 한 번 섞은 목록을 차례로 잘라 주므로 서로 겹치지 않는다
 * (앞사람이 누른 자리를 봐도 쓸 수 없다). 속담이 모자라면 다시 섞어 잇는다.
 */
export function makeQuestionSets(players: number, rng: Rng, count = ROUNDS): Question[][] {
  let pool = shuffled(PROVERBS, rng)
  return Array.from({ length: players }, () => {
    if (pool.length < count) pool = shuffled(PROVERBS, rng)
    const set = pool.slice(0, count)
    pool = pool.slice(count)
    return set.map((p) => toQuestion(p, rng))
  })
}

export function makeRecord(piece: Piece, ms: number, wrong = 0): ProverbRecord {
  return { piece, ms: Math.round(Math.min(MAX_MS, Math.max(0, ms)) / 10) * 10, wrong }
}

/** 기록 아래 한 줄: 오답이 없으면 없다고, 있으면 몇 개에 몇 초가 붙었는지 */
export function wrongText(r: ProverbRecord): string {
  if (r.ms >= MAX_MS) return '시간 초과'
  return r.wrong > 0 ? `오답 ${r.wrong}개 +${(r.wrong * PENALTY_MS) / 1000}초` : '오답 없음'
}

export const sec = (ms: number) => (ms / 1000).toFixed(2)

export function recordText(r: ProverbRecord): string {
  return `${sec(r.ms)}초`
}

export function whyText(r: ProverbRecord): string {
  return `${sec(r.ms)}초, 가장 오래 걸림`
}
