import type { Rng } from '../../domain/rng'

/** 속도가 바뀌는 구간 수(구간 길이는 모두 같다) */
export const SEGMENTS = 6
export const MIN_MS = 6000
export const MAX_MS = 9000
/** 도착 시간 간격의 최소 단위: 등수가 눈으로 구분되게 */
export const SLOT_MS = 100
const SLOTS = (MAX_MS - MIN_MS) / SLOT_MS + 1

export interface Runner {
  /** 구간 k를 다 지나는 시각(ms). 마지막 값이 도착 시각 */
  cuts: number[]
  finishMs: number
}

export interface Race {
  runners: Runner[]
  /** 주자별 등수(1부터) */
  ranks: number[]
  /** 꼴찌 주자 인덱스 */
  loser: number
  /** 꼴찌가 들어오는 시각 */
  endMs: number
}

/**
 * 출발 전에 결과를 모두 정한다. 주자마다 도착 시각(6~9초, 서로 다름)을 뽑고,
 * 그 시간을 구간별 무작위 비율로 나눠 구간 속도를 만든다.
 */
export function makeRace(count: number, rng: Rng): Race {
  const used = new Set<number>()
  const runners: Runner[] = []
  for (let i = 0; i < count; i++) {
    let slot = Math.min(SLOTS - 1, Math.floor(rng() * SLOTS))
    while (used.has(slot)) slot = (slot + 1) % SLOTS
    used.add(slot)
    const finishMs = MIN_MS + slot * SLOT_MS
    const weights = Array.from({ length: SEGMENTS }, () => 0.5 + rng())
    const sum = weights.reduce((a, b) => a + b, 0)
    let acc = 0
    const cuts = weights.map((w) => (acc += (w / sum) * finishMs))
    cuts[SEGMENTS - 1] = finishMs
    runners.push({ cuts, finishMs })
  }
  const byFinish = runners.map((_, i) => i).sort((a, b) => runners[a].finishMs - runners[b].finishMs)
  const ranks = runners.map(() => 0)
  byFinish.forEach((runner, place) => {
    ranks[runner] = place + 1
  })
  const loser = byFinish[byFinish.length - 1]
  return { runners, ranks, loser, endMs: runners[loser].finishMs }
}

/** 출발 후 경과 시간 → 위치 0(출발선)~1(결승선) */
export function positionAt(runner: Runner, elapsedMs: number): number {
  if (elapsedMs <= 0) return 0
  if (elapsedMs >= runner.finishMs) return 1
  let prev = 0
  for (let k = 0; k < SEGMENTS; k++) {
    const cut = runner.cuts[k]
    if (elapsedMs < cut) return (k + (elapsedMs - prev) / (cut - prev)) / SEGMENTS
    prev = cut
  }
  return 1
}

/** 그 시각까지 들어온 주자 수 */
export function finishedCount(race: Race, elapsedMs: number): number {
  return race.runners.filter((r) => elapsedMs >= r.finishMs).length
}
