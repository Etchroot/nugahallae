import { useEffect, useRef, useState } from 'react'
import type { GameProps } from '../types'
import type { Piece } from '../../domain/pieces'
import { defaultRng } from '../../domain/rng'
import type { Rng } from '../../domain/rng'
import { playSfx } from '../../platform/sound'
import { GameFrame } from '../shared/GameFrame'
import { NextButton } from '../shared/NextButton'
import { RankList } from '../shared/RankList'
import { useScreenGuard } from '../shared/useScreenGuard'
import { useRecordFinish } from '../shared/useRecordFinish'
import {
  GOAL_M,
  MAX_MS,
  START,
  isGoal,
  makeRecord,
  makeTimeoutRecord,
  meters,
  press,
  progress,
  recordText,
  whyText,
} from './logic'
import type { Foot, Run, SprintRecord } from './logic'
import './sprint.css'

const TICK_MS = 16
const RULE = '두 발 번갈아 누르기. 가장 늦으면 벌칙'

/** ready: 시작 전 / armed: 첫 누름을 기다림 / running: 달리는 중 / done: 기록 표시 */
type Phase = 'ready' | 'armed' | 'running' | 'done'

export function SprintGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  const [idx, setIdx] = useState(0)
  const [phase, setPhase] = useState<Phase>('ready')
  const [run, setRun] = useState<Run>(START)
  const [elapsed, setElapsed] = useState(0)
  const [records, setRecords] = useState<SprintRecord[]>([])
  const [lastRec, setLastRec] = useState<SprintRecord | null>(null)
  const phaseRef = useRef<Phase>('ready')
  const runRef = useRef<Run>(START)
  const t0 = useRef(0)
  const interval = useRef<ReturnType<typeof setInterval> | null>(null)
  const { guard, prime } = useScreenGuard(now)

  const { ranked, overlay, finish } = useRecordFinish<SprintRecord>({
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

  const setP = (p: Phase) => {
    phaseRef.current = p
    setPhase(p)
  }

  const end = (rec: SprintRecord, shownMs: number) => {
    stopTick()
    playSfx('record')
    prime()
    setRecords((rs) => [...rs, rec])
    setLastRec(rec)
    setElapsed(shownMs)
    setP('done')
  }
  const endRef = useRef(end)
  endRef.current = end

  const start = () => {
    if (phaseRef.current !== 'ready') return
    runRef.current = START
    setRun(START)
    setElapsed(0)
    setLastRec(null)
    playSfx('goBeep')
    setP('armed')
  }

  const step = (foot: Foot) => {
    const p = phaseRef.current
    if (p !== 'armed' && p !== 'running') return
    const t = now()
    if (p === 'armed') {
      // 첫 누름에 시간이 시작된다
      t0.current = t
      setP('running')
      interval.current = setInterval(() => {
        const e = now() - t0.current
        if (e >= MAX_MS) endRef.current(makeTimeoutRecord(order[idx], runRef.current.steps), MAX_MS)
        else setElapsed(e)
      }, TICK_MS)
    }
    const e = t - t0.current
    if (e >= MAX_MS) {
      end(makeTimeoutRecord(order[idx], runRef.current.steps), MAX_MS)
      return
    }
    const after = press(runRef.current, foot)
    if (after === runRef.current) return
    runRef.current = after
    setRun(after)
    playSfx('tapSoft')
    if (isGoal(after)) end(makeRecord(order[idx], e), e)
  }

  const next = () => {
    if (phaseRef.current !== 'done') return
    if (idx + 1 >= order.length) {
      finish(records)
      return
    }
    setIdx(idx + 1)
    runRef.current = START
    setRun(START)
    setElapsed(0)
    setLastRec(null)
    setP('ready')
  }

  const piece: Piece = order[Math.min(idx, order.length - 1)]
  const isLast = idx + 1 >= order.length

  if (ranked) {
    return (
      <div className="rg-root">
        <div className="rg-bar">{RULE}</div>
        <RankList rows={ranked.map((r) => ({ piece: r.piece, text: recordText(r) }))} />
        {overlay && (
          <div className="rg-overlay" role="status">
            {overlay}
          </div>
        )}
      </div>
    )
  }

  const active = phase === 'armed' || phase === 'running'
  const nextFoot: Foot | null = !active ? null : run.last === null ? null : run.last === 'L' ? 'R' : 'L'
  const footButton = (foot: Foot, label: string) => (
    <button
      type="button"
      className={'sprint-foot' + (active && (nextFoot === null || nextFoot === foot) ? ' sprint-turn' : '')}
      disabled={!active}
      onPointerDown={() => step(foot)}
      onContextMenu={(e) => e.preventDefault()}
    >
      {label}
    </button>
  )

  return (
    <GameFrame
      rule={RULE}
      turn={piece}
      footer={
        phase === 'ready' ? (
          <button key="start" type="button" className="rg-btn" onClick={guard(start)}>
            시작
          </button>
        ) : phase === 'done' ? (
          <NextButton key="next" last={isLast} onNext={guard(next)} />
        ) : null
      }
    >
      <div className="rg-big" data-testid="sprint-meters">
        {phase === 'done' && lastRec ? recordText(lastRec).replace(/ \(.*$/, '') : `${meters(run)}m`}
      </div>
      <div className="rg-note" data-testid="sprint-note">
        {phase === 'ready'
          ? `${GOAL_M}m 달리기`
          : phase === 'armed'
            ? '아무 발이나 누르면 출발'
            : phase === 'running'
              ? `${(elapsed / 1000).toFixed(1)}초`
              : lastRec && isGoal(run)
                ? '도착'
                : '시간 종료'}
      </div>
      <div className="sprint-track" aria-hidden="true">
        <div className="sprint-goal" />
        <div className="sprint-rail">
          <div
            className="sprint-me"
            data-testid="sprint-me"
            style={{ left: `${progress(run) * 100}%`, background: piece.color }}
          >
            {piece.emoji}
          </div>
        </div>
      </div>
      <div className="sprint-feet">
        {footButton('L', '왼발')}
        {footButton('R', '오른발')}
      </div>
    </GameFrame>
  )
}
