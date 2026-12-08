import type { Rng } from '../../domain/rng'

export const PERIOD_START_MS = 1400
export const PERIOD_MIN_MS = 700
/** 바퀴마다 4%씩 빨라진다 */
export const SPEED_UP = 0.96
export const WINDOW_START_MS = 220
export const WINDOW_MIN_MS = 130
/** 바퀴마다 구간이 이만큼 좁아진다 */
export const WINDOW_STEP_MS = 6
export const COUNT_STEP_MS = 700

/** lap번째 바퀴(0부터)의 주기 */
export function periodOf(lap: number): number {
  return Math.max(PERIOD_MIN_MS, PERIOD_START_MS * SPEED_UP ** Math.max(0, lap))
}

/** lap번째 바퀴에서 줄이 바닥을 지나는 순간 앞뒤로 허용하는 시간 */
export function windowOf(lap: number): number {
  return Math.max(WINDOW_MIN_MS, WINDOW_START_MS - WINDOW_STEP_MS * Math.max(0, lap))
}

/** lap번째 바퀴에서 줄이 바닥을 지나는 시각(시작 기준 ms). 줄은 바닥에서 출발해 한 바퀴 돌아온다 */
export function beatAt(lap: number): number {
  let t = 0
  for (let i = 0; i <= lap; i++) t += periodOf(i)
  return t
}

/** 그 바퀴의 판정이 끝나는 시각 */
export function closeAt(lap: number): number {
  return beatAt(lap) + windowOf(lap)
}

/** 시각 t에 눌렀을 때 lap번째 바퀴를 넘었는지 */
export function inWindow(t: number, lap: number): boolean {
  return Math.abs(t - beatAt(lap)) <= windowOf(lap)
}

/** 줄의 위치(0~1). 0과 1이 바닥, 0.5가 꼭대기 */
export function ropePhase(t: number): number {
  if (t <= 0) return 0
  let start = 0
  for (let lap = 0; ; lap++) {
    const p = periodOf(lap)
    if (t < start + p) return (t - start) / p
    start += p
  }
}

/** 그 바퀴에 걸린 사람들: 구간 밖에서 눌렀거나, 줄이 지나갈 때까지 누르지 않은 사람 */
export function caughtOf(players: number, jumped: ReadonlySet<number>, fouled: ReadonlySet<number>): number[] {
  const out: number[] = []
  for (let i = 0; i < players; i++) if (fouled.has(i) || !jumped.has(i)) out.push(i)
  return out
}

/** 같은 바퀴에 여럿이 걸리면 그중 한 명을 무작위로 */
export function pickOne(list: readonly number[], rng: Rng): number {
  return list[Math.min(list.length - 1, Math.floor(rng() * list.length))]
}
