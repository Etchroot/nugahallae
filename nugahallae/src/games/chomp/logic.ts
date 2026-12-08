export const COLS = 5
export const ROWS = 4
export const CELLS = COLS * ROWS
/** 왼쪽 위 한 칸이 매운 조각 */
export const HOT = 0

export interface ChompState {
  /** 칸마다 남아 있는지(행 우선: 번호 = 행 × 5 + 열) */
  alive: boolean[]
  /** 지금 차례(order의 번호) */
  turn: number
  /** 매운 조각을 먹은 사람(order의 번호). 없으면 null */
  loser: number | null
}

export function initChomp(): ChompState {
  return { alive: Array.from({ length: CELLS }, () => true), turn: 0, loser: null }
}

export const rowOf = (i: number) => Math.floor(i / COLS)
export const colOf = (i: number) => i % COLS

/** i번 칸을 고르면 함께 사라지는 칸(그 칸과 오른쪽·아래쪽 전부, 이미 없는 칸 포함) */
export function reach(i: number): number[] {
  const out: number[] = []
  for (let r = rowOf(i); r < ROWS; r++) for (let c = colOf(i); c < COLS; c++) out.push(r * COLS + c)
  return out
}

/** 남은 조각 수(매운 조각 포함) */
export function remaining(s: ChompState): number {
  return s.alive.filter(Boolean).length
}

/**
 * 차례인 사람이 i번 칸을 고른다. 고를 수 없으면 같은 상태를 그대로 돌려준다.
 * 매운 조각을 고르면 그 사람이 벌칙이고, 다른 조각은 그대로 남는다.
 */
export function eat(s: ChompState, i: number, players: number): ChompState {
  if (s.loser !== null) return s
  if (!Number.isInteger(i) || i < 0 || i >= CELLS || !s.alive[i]) return s
  if (i === HOT) {
    return { ...s, alive: s.alive.map((a, k) => (k === HOT ? false : a)), loser: s.turn }
  }
  const gone = new Set(reach(i))
  return { alive: s.alive.map((a, k) => a && !gone.has(k)), turn: (s.turn + 1) % players, loser: null }
}
