import { useEffect, useRef, useState } from 'react'
import type { GameProps } from '../types'
import { defaultRng } from '../../domain/rng'
import type { Rng } from '../../domain/rng'
import { playSfx } from '../../platform/sound'
import { GameFrame } from '../shared/GameFrame'
import { NextButton } from '../shared/NextButton'
import { RankList } from '../shared/RankList'
import { useScreenGuard } from '../shared/useScreenGuard'
import { useRecordFinish } from '../shared/useRecordFinish'
import {
  AUTO_MS,
  ENTRY,
  EXIT,
  PRESS_LOCK_MS,
  ROUNDS,
  carX,
  diffText,
  exitMs,
  isOverdue,
  makeRecord,
  makeSpeeds,
  recordText,
  signedDiff,
  whyText,
} from './logic'
import type { TunnelRecord } from './logic'
import './tunnel.css'

const RULE = '차가 나올 순간에 누르기. 가장 어긋나면 벌칙'
const TICK_MS = 16

type Phase = 'ready' | 'run' | 'shown'

export function TunnelGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  // 차 빠르기는 사람마다 새로 뽑는다(앞사람 차를 보고 박자를 익힐 수 없게). 속도 구간은 같아 난이도는 같다
  const [speeds, setSpeeds] = useState(() => makeSpeeds(rng))
  const speedsRef = useRef(speeds)
  const [idx, setIdx] = useState(0)
  const [phase, setPhase] = useState<Phase>('ready')
  const [round, setRound] = useState(0)
  const [t, setT] = useState(0)
  const [diffs, setDiffs] = useState<number[]>([])
  const [records, setRecords] = useState<TunnelRecord[]>([])
  const [retry, setRetry] = useState(false)
  const phaseRef = useRef<Phase>('ready')
  const roundRef = useRef(0)
  const idxRef = useRef(0)
  const diffsRef = useRef<number[]>([])
  const t0 = useRef(0)
  const interval = useRef<ReturnType<typeof setInterval> | null>(null)
  const { guard, prime } = useScreenGuard(now)

  const { ranked, overlay, finish } = useRecordFinish<TunnelRecord>({
    onFinish,
    rng,
    score: (r) => r.total,
    worse: 'higher',
    why: whyText,
  })

  const setP = (p: Phase) => {
    phaseRef.current = p
    setPhase(p)
  }
  const stopTick = () => {
    if (interval.current !== null) clearInterval(interval.current)
    interval.current = null
  }
  useEffect(() => stopTick, [])

  // 달리는 도중 화면이 가려지면 그 차는 무효 → 같은 차를 다시
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState !== 'hidden' || phaseRef.current !== 'run') return
      stopTick()
      setT(0)
      setRetry(true)
      setP('ready')
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  /** 누른 시각(출발 뒤 ms)으로 이번 차를 확정한다 */
  const settle = (pressMs: number) => {
    stopTick()
    const next = [...diffsRef.current, signedDiff(speedsRef.current[roundRef.current], pressMs)]
    diffsRef.current = next
    setDiffs(next)
    setT(pressMs)
    if (next.length >= ROUNDS) setRecords((rs) => [...rs, makeRecord(order[idxRef.current], next)])
    playSfx('stopClick')
    prime()
    setP('shown')
  }

  const go = () => {
    playSfx('goBeep')
    t0.current = now()
    setT(0)
    setRetry(false)
    setP('run')
    interval.current = setInterval(() => {
      if (phaseRef.current !== 'run') return
      const elapsed = now() - t0.current
      const speed = speedsRef.current[roundRef.current]
      if (isOverdue(speed, elapsed)) {
        settle(exitMs(speed) + AUTO_MS)
        return
      }
      setT(elapsed)
    }, TICK_MS)
  }

  const start = () => {
    if (phaseRef.current !== 'ready') return
    go()
  }

  const press = () => {
    if (phaseRef.current !== 'run') return
    const elapsed = now() - t0.current
    if (elapsed < PRESS_LOCK_MS) return
    settle(elapsed)
  }

  const nextCar = () => {
    if (phaseRef.current !== 'shown' || roundRef.current + 1 >= ROUNDS) return
    roundRef.current += 1
    setRound(roundRef.current)
    go()
  }

  const next = () => {
    if (phaseRef.current !== 'shown' || roundRef.current + 1 < ROUNDS) return
    if (idx + 1 >= order.length) {
      finish(records)
      return
    }
    idxRef.current = idx + 1
    roundRef.current = 0
    diffsRef.current = []
    speedsRef.current = makeSpeeds(rng)
    setSpeeds(speedsRef.current)
    setIdx(idx + 1)
    setRound(0)
    setDiffs([])
    setT(0)
    setP('ready')
  }

  if (ranked) {
    return (
      <GameFrame rule={RULE} overlay={overlay}>
        <RankList rows={ranked.map((r) => ({ piece: r.piece, text: recordText(r) }))} />
      </GameFrame>
    )
  }

  const piece = order[Math.min(idx, order.length - 1)]
  const isLast = idx + 1 >= order.length
  const lastRound = round + 1 >= ROUNDS
  const speed = speeds[round]
  const x = carX(speed, t)
  // 달리는 동안에는 터널 안으로 들어간 차를 그리지 않는다(누르기 전에는 나오지 않는다)
  const carVisible = phase === 'shown' || x <= ENTRY + 0.12
  const lastDiff = diffs[diffs.length - 1] ?? 0

  let note = '차가 터널 끝으로 나올 때 누르기'
  if (retry) note = '다시 하기'
  if (phase === 'run') note = `${round + 1}번째 차`
  if (phase === 'shown') {
    note = lastRound ? `${diffText(lastDiff)} · ${recordText(makeRecord(piece, diffs))}` : diffText(lastDiff)
  }

  return (
    <GameFrame
      rule={RULE}
      turn={piece}
      footer={
        phase === 'ready' ? (
          <button key="start" type="button" className="rg-btn" onClick={guard(start)}>
            시작
          </button>
        ) : phase === 'run' ? (
          <button
            key="press"
            type="button"
            className="rg-btn rg-danger"
            onPointerDown={press}
            onKeyDown={(e) => {
              if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
                e.preventDefault()
                press()
              }
            }}
            onContextMenu={(e) => e.preventDefault()}
          >
            지금
          </button>
        ) : lastRound ? (
          <NextButton key="next" last={isLast} onNext={guard(next)} />
        ) : (
          <button key="car" type="button" className="rg-btn" onClick={guard(nextCar)}>
            다음 차
          </button>
        )
      }
    >
      <div className="tunnel-road" data-testid="tunnel-road" aria-hidden="true">
        <div className="tunnel-lane" />
        {carVisible && (
          <span
            className="tunnel-car"
            data-testid="tunnel-car"
            data-x={x.toFixed(3)}
            // 많이 늦게 누르면 차가 길 밖으로 나가 버리므로 오른쪽 끝에 세워 보여 준다
            style={{ left: `${Math.min(1, x) * 100}%` }}
          >
            🚗
          </span>
        )}
        <div
          className={'tunnel-body' + (phase === 'shown' ? ' tunnel-open' : '')}
          style={{ left: `${ENTRY * 100}%`, width: `${(EXIT - ENTRY) * 100}%` }}
        />
        {phase === 'shown' && <div className="tunnel-mark" style={{ left: `${EXIT * 100}%` }} />}
      </div>
      <div className="rg-note">{note}</div>
    </GameFrame>
  )
}
