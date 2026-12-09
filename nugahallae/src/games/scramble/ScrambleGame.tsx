import { useEffect, useRef, useState } from 'react'
import type { GameProps } from '../types'
import { defaultRng } from '../../domain/rng'
import type { Rng } from '../../domain/rng'
import { playSfx } from '../../platform/sound'
import { GameFrame } from '../shared/GameFrame'
import { NextButton } from '../shared/NextButton'
import { RankList } from '../shared/RankList'
import { useRecordFinish } from '../shared/useRecordFinish'
import { useScreenGuard } from '../shared/useScreenGuard'
import { MAX_MS, PENALTY_MS, assemble, makePuzzleSets, makeRecord, recordText, whyText } from './logic'
import type { ScrambleRecord } from './logic'
import './scramble.css'

const RULE = '글자 눌러 낱말 만들기. 가장 느리면 벌칙'
const TICK_MS = 100
const PENALTY_SEC = PENALTY_MS / 1000

type Phase = 'ready' | 'playing' | 'done'

export function ScrambleGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  // 사람마다 다른 낱말(글자 수 구성은 같다)
  const [sets] = useState(() => makePuzzleSets(rng, order.length))
  const [idx, setIdx] = useState(0)
  const puzzles = sets[Math.min(idx, sets.length - 1)]
  const [phase, setPhase] = useState<Phase>('ready')
  const [q, setQ] = useState(0)
  const [shown, setShown] = useState(0)
  /** 위 칸에 올린 타일 번호(순서대로) */
  const [picked, setPicked] = useState<number[]>([])
  const [miss, setMiss] = useState(false)
  const [records, setRecords] = useState<ScrambleRecord[]>([])
  const [lastRec, setLastRec] = useState<ScrambleRecord | null>(null)
  const [wrongs, setWrongs] = useState(0)
  const run = useRef({ phase: 'ready' as Phase, t0: 0, penalty: 0, q: 0, picked: [] as number[] })
  const interval = useRef<ReturnType<typeof setInterval> | null>(null)
  const { guard, prime } = useScreenGuard(now)

  const { ranked, overlay, finish } = useRecordFinish<ScrambleRecord>({
    onFinish,
    rng,
    score: (r) => r.ms,
    worse: 'higher',
    why: whyText,
  })

  const stopTick = () => {
    if (interval.current !== null) clearInterval(interval.current)
    interval.current = null
  }
  useEffect(() => stopTick, [])

  const elapsed = () => now() - run.current.t0 + run.current.penalty

  const put = (list: number[]) => {
    run.current.picked = list
    setPicked(list)
  }

  const end = (ms: number) => {
    stopTick()
    run.current.phase = 'done'
    const rec = makeRecord(order[idx], ms)
    playSfx('record')
    prime()
    setRecords((rs) => [...rs, rec])
    setLastRec(rec)
    setPhase('done')
  }

  const start = () => {
    if (run.current.phase !== 'ready') return
    run.current = { phase: 'playing', t0: now(), penalty: 0, q: 0, picked: [] }
    playSfx('goBeep')
    setQ(0)
    setShown(0)
    setPicked([])
    setMiss(false)
    setWrongs(0)
    setPhase('playing')
    interval.current = setInterval(() => {
      const e = elapsed()
      if (e >= MAX_MS) end(MAX_MS)
      else setShown(e)
    }, TICK_MS)
  }

  /** 아래 타일을 눌러 위 칸에 올린다. 다 채우면 바로 확인한다 */
  const lift = (i: number) => {
    const r = run.current
    if (r.phase !== 'playing' || r.picked.includes(i)) return
    const puzzle = puzzles[r.q]
    const list = [...r.picked, i]
    if (list.length < puzzle.tiles.length) {
      playSfx('tapSoft')
      put(list)
      return
    }
    put([])
    if (assemble(puzzle.tiles, list) !== puzzle.word) {
      r.penalty += PENALTY_MS
      playSfx('buzz')
      setMiss(true)
      setWrongs((n) => n + 1)
      setShown(Math.min(elapsed(), MAX_MS))
      return
    }
    playSfx('success')
    setMiss(false)
    const e = elapsed()
    if (e >= MAX_MS || r.q + 1 >= puzzles.length) {
      end(Math.min(e, MAX_MS))
      return
    }
    r.q += 1
    setQ(r.q)
    setShown(e)
  }

  /** 위 칸을 눌러 타일을 되돌린다 */
  const drop = (slot: number) => {
    const r = run.current
    if (r.phase !== 'playing' || slot >= r.picked.length) return
    playSfx('tapSoft')
    put(r.picked.filter((_, k) => k !== slot))
  }

  const next = () => {
    if (run.current.phase !== 'done') return
    if (idx + 1 >= order.length) {
      finish(records)
      return
    }
    run.current.phase = 'ready'
    setIdx(idx + 1)
    setLastRec(null)
    setMiss(false)
    setPhase('ready')
  }

  if (ranked) {
    return (
      <GameFrame rule={RULE} overlay={overlay}>
        <RankList rows={ranked.map((r) => ({ piece: r.piece, text: recordText(r) }))} />
      </GameFrame>
    )
  }

  const piece = order[Math.min(idx, order.length - 1)]
  const puzzle = puzzles[q]
  const footer =
    phase === 'ready' ? (
      <button key="start" type="button" className="rg-btn" onClick={guard(start)}>
        시작
      </button>
    ) : phase === 'done' ? (
      <NextButton key="next" last={idx + 1 >= order.length} onNext={guard(next)} />
    ) : null

  return (
    <GameFrame rule={RULE} turn={piece} footer={footer}>
      {phase === 'ready' && <p className="rg-note">시작 누르면 섞인 글자 표시</p>}
      {phase === 'playing' && (
        <>
          <p className="rg-note" data-testid="progress">
            {q + 1} / {puzzles.length} · {(shown / 1000).toFixed(1)}초{miss ? ` · 오답 +${PENALTY_SEC}초` : ''}
          </p>
          <div className="scramble-row" data-testid="slots">
            {puzzle.tiles.map((_, k) => {
              const filled = k < picked.length
              return (
                <button
                  key={k}
                  type="button"
                  data-testid={`slot-${k}`}
                  className={'scramble-slot' + (filled ? ' scramble-filled' : '')}
                  aria-label={filled ? `${k + 1}번째 칸 ${puzzle.tiles[picked[k]]}, 누르면 되돌리기` : `${k + 1}번째 칸 비어 있음`}
                  disabled={!filled}
                  onClick={() => drop(k)}
                >
                  {filled ? puzzle.tiles[picked[k]] : ''}
                </button>
              )
            })}
          </div>
          <div className="scramble-row" data-testid="tiles">
            {puzzle.tiles.map((ch, i) => {
              const used = picked.includes(i)
              return (
                <button
                  key={`${q}-${i}`}
                  type="button"
                  data-testid={`tile-${i}`}
                  className={'scramble-tile' + (used ? ' scramble-used' : '')}
                  aria-label={`글자 ${ch}`}
                  disabled={used}
                  onClick={() => lift(i)}
                >
                  {ch}
                </button>
              )
            })}
          </div>
        </>
      )}
      {phase === 'done' && lastRec && (
        <>
          <div className="rg-big">{recordText(lastRec)}</div>
          <p className="rg-note" data-testid="done-note">
            {lastRec.ms >= MAX_MS ? '시간 종료' : wrongs > 0 ? `오답 ${wrongs}번 +${wrongs * PENALTY_SEC}초` : ''}
          </p>
        </>
      )}
    </GameFrame>
  )
}
