import { useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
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
  DURATION_MS,
  SPIN_ZERO,
  angleOf,
  deadZoneRadius,
  inDeadZone,
  recordText,
  spunDeg,
  stepSpin,
  turnsOf,
  whyText,
} from './logic'
import type { CrankRecord, Spin } from './logic'
import './crank.css'

const TICK_MS = 16
const RULE = '5초 동안 많이 돌리기. 가장 적으면 벌칙'

/** ready: 시작 전 / armed: 첫 움직임을 기다림 / running: 5초 재는 중 / done: 기록 표시 */
type Phase = 'ready' | 'armed' | 'running' | 'done'

export function CrankGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  const [idx, setIdx] = useState(0)
  const [phase, setPhase] = useState<Phase>('ready')
  const [total, setTotal] = useState(0)
  const [angle, setAngle] = useState(-90)
  const [elapsed, setElapsed] = useState(0)
  const [records, setRecords] = useState<CrankRecord[]>([])
  const phaseRef = useRef<Phase>('ready')
  const totalRef = useRef(0)
  const spin = useRef<Spin>(SPIN_ZERO)
  const t0 = useRef(0)
  /** 끌고 있는 손가락과 그 직전 각도(무시 구역에 있으면 null) */
  const drag = useRef<{ id: number; prev: number | null } | null>(null)
  const interval = useRef<ReturnType<typeof setInterval> | null>(null)
  const { guard, prime } = useScreenGuard(now)

  const { ranked, overlay, finish } = useRecordFinish<CrankRecord>({
    onFinish,
    rng,
    score: (r) => r.turns,
    worse: 'lower',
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

  const end = () => {
    if (phaseRef.current !== 'running') return
    stopTick()
    drag.current = null
    playSfx('record')
    prime()
    setRecords((rs) => [...rs, { piece: order[idx], turns: turnsOf(totalRef.current) }])
    setTotal(totalRef.current)
    setElapsed(DURATION_MS)
    setP('done')
  }
  const endRef = useRef(end)
  endRef.current = end

  const start = () => {
    if (phaseRef.current !== 'ready') return
    totalRef.current = 0
    spin.current = SPIN_ZERO
    drag.current = null
    setTotal(0)
    setElapsed(0)
    playSfx('goBeep')
    setP('armed')
  }

  /** 손가락 위치의 각도. 중심 가까이(무시 구역)면 null */
  const readAngle = (e: ReactPointerEvent<HTMLDivElement>): number | null => {
    const r = e.currentTarget.getBoundingClientRect()
    const cx = r.left + r.width / 2
    const cy = r.top + r.height / 2
    if (inDeadZone(cx, cy, e.clientX, e.clientY, deadZoneRadius(r.width / 2))) return null
    return angleOf(cx, cy, e.clientX, e.clientY)
  }

  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    const p = phaseRef.current
    if ((p !== 'armed' && p !== 'running') || drag.current) return
    e.currentTarget.setPointerCapture?.(e.pointerId)
    const a = readAngle(e)
    drag.current = { id: e.pointerId, prev: a }
    if (a !== null) setAngle(a)
  }

  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current
    const p = phaseRef.current
    if (!d || d.id !== e.pointerId || (p !== 'armed' && p !== 'running')) return
    const a = readAngle(e)
    const prev = d.prev
    d.prev = a
    if (a === null || prev === null) return
    const moved = stepSpin(spin.current, prev, a)
    if (moved.pos === spin.current.pos) return
    const t = now()
    if (p === 'armed') {
      // 첫 움직임에 5초가 시작된다
      t0.current = t
      setP('running')
      interval.current = setInterval(() => {
        const el = now() - t0.current
        if (el >= DURATION_MS) endRef.current()
        else setElapsed(el)
      }, TICK_MS)
    } else if (t - t0.current >= DURATION_MS) {
      end()
      return
    }
    spin.current = moved
    totalRef.current = spunDeg(moved)
    setTotal(totalRef.current)
    setAngle(a)
  }

  const onUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (drag.current?.id === e.pointerId) drag.current = null
  }

  const next = () => {
    if (phaseRef.current !== 'done') return
    if (idx + 1 >= order.length) {
      finish(records)
      return
    }
    setIdx(idx + 1)
    totalRef.current = 0
    spin.current = SPIN_ZERO
    setTotal(0)
    setElapsed(0)
    setAngle(-90)
    setP('ready')
  }

  const piece: Piece = order[Math.min(idx, order.length - 1)]
  const isLast = idx + 1 >= order.length

  if (ranked) {
    return (
      <GameFrame rule={RULE} overlay={overlay}>
        <RankList rows={ranked.map((r) => ({ piece: r.piece, text: recordText(r) }))} />
      </GameFrame>
    )
  }

  const active = phase === 'armed' || phase === 'running'
  const left = Math.max(0, (DURATION_MS - elapsed) / 1000)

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
      <div className="rg-big" data-testid="crank-turns">
        {turnsOf(total).toFixed(1)}바퀴
      </div>
      <div className="rg-note">
        {phase === 'ready'
          ? '시작 누르고 한 방향으로 돌리기'
          : phase === 'armed'
            ? '돌리기 시작하면 5초 측정'
            : phase === 'running'
              ? `남은 시간 ${left.toFixed(1)}초`
              : '끝'}
      </div>
      <div
        className={'crank-dial' + (active ? ' crank-on' : '')}
        data-testid="crank-dial"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div className="crank-spin" style={{ transform: `rotate(${angle}deg)` }}>
          <div className="crank-arm" />
          <div className="crank-knob" />
        </div>
        <div className="crank-hub" />
      </div>
    </GameFrame>
  )
}
