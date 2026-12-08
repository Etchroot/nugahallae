import type { Rng } from '../../domain/rng'

export const SIZE = 5
export const CELLS = SIZE * SIZE
export const MINES = 3

export interface MineState {
  /** 칸마다 지뢰 여부 */
  field: boolean[]
  open: boolean[]
  /** 지금까지 안전하게 연 횟수(차례 계산용) */
  moves: number
  /** 밟은 지뢰 칸. 아직 아니면 null */
  hit: number | null
}

/** 25칸 중 서로 다른 3칸에 지뢰를 놓는다 */
export function makeField(rng: Rng): boolean[] {
  const cells = Array.from({ length: CELLS }, (_, i) => i)
  const field = Array.from({ length: CELLS }, () => false)
  for (let k = 0; k < MINES; k++) {
    const j = k + Math.min(cells.length - k - 1, Math.floor(rng() * (cells.length - k)))
    ;[cells[k], cells[j]] = [cells[j], cells[k]]
    field[cells[k]] = true
  }
  return field
}

/** 주변 8칸의 지뢰 수 */
export function neighborCount(field: boolean[], index: number): number {
  const row = Math.floor(index / SIZE)
  const col = index % SIZE
  let count = 0
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue
      const r = row + dr
      const c = col + dc
      if (r < 0 || r >= SIZE || c < 0 || c >= SIZE) continue
      if (field[r * SIZE + c]) count++
    }
  }
  return count
}

export function initMine(rng: Rng): MineState {
  return { field: makeField(rng), open: Array.from({ length: CELLS }, () => false), moves: 0, hit: null }
}

/** 지금 차례인 사람(인원수 기준 인덱스) */
export function currentTurn(s: MineState, players: number): number {
  return s.moves % players
}

/** 칸을 연다. 이미 열렸거나 끝난 뒤면 같은 상태를 그대로 돌려준다 */
export function openCell(s: MineState, index: number): MineState {
  if (s.hit !== null || index < 0 || index >= CELLS || s.open[index]) return s
  const open = s.open.slice()
  open[index] = true
  if (s.field[index]) return { ...s, open, hit: index }
  return { ...s, open, moves: s.moves + 1 }
}
