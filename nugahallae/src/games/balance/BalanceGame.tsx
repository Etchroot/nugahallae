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
import { LIMIT_MS, START, STEP_MS, isOff, makeWind, recordText, step, whyText, windAt } from './logic'
import type { BalanceRecord, BallState, Input } from './logic'
import './balance.css'

const TICK_MS = 16
const RULE = '공을 가장 빨리 떨어뜨리면 벌칙'
/** 막대 반 길이(SVG 단위) */
const HALF = 130
const BALL_R = 12

type Phase = 'ready' | 'running' | 'done'
type Side = 'left' | 'right'

export function BalanceGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  const [wind] = useState(() => makeWind(rng))
  const [idx, setIdx] = useState(0)
  const [phase, setPhase] = useState<Phase>('ready')
  const [view, setView] = useState<BallState>(START)
  const [shownMs, setShownMs] = useState(0)
  const [held, setHeld] = useState({ left: false, right: false })
  const [records, setRecords] = useState<BalanceRecord[]>([])
  const [note, setNote] = useState('')
  const phaseRef = useRef<Phase>('ready')
  const heldRef = useRef({ left: false, right: false })
  const sim = useRef<BallState>(START)
  const simMs = useRef(0)
  const t0 = useRef(0)
  const interval = useRef<ReturnType<typeof setInterval> | null>(null)
  const { guard, prime } = useScreenGuard(now)

  const { ranked, overlay, finish } = useRecordFinish<BalanceRecord>({
    onFinish,
    rng,
    score: (r) => r.ms,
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
  const release = () => {
    heldRef.current = { left: false, right: false }
    setHeld(heldRef.current)
  }
  const reset = () => {
    sim.current = START
    simMs.current = 0
    setView(START)
    setShownMs(0)
    release()
  }

  const closeTurn = (ms: number) => {
    stopTick()
    playSfx(ms >= LIMIT_MS ? 'success' : 'buzz')
    prime()
    setRecords((rs) => [...rs, { piece: order[idx], ms }])
    setView(sim.current)
    setShownMs(ms)
    setNote(ms >= LIMIT_MS ? '끝까지 버팀' : '공 떨어짐')
    release()
    setP('done')
  }

  // 화면을 벗어나면 진행 중인 시도는 무효 → 같은 사람이 처음부터 다시
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState !== 'hidden' || phaseRef.current !== 'running') return
      stopTick()
      sim.current = START
      simMs.current = 0
      heldRef.current = { left: false, right: false }
      setHeld(heldRef.current)
      setView(START)
      setShownMs(0)
      setNote('다시 하기')
      setP('ready')
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  const start = () => {
    if (phaseRef.current !== 'ready') return
    playSfx('goBeep')
    reset()
    setNote('')
    t0.current = now()
    setP('running')
    interval.current = setInterval(() => {
      // 화면 갱신 간격과 상관없이 늘 같은 크기의 스텝으로 계산한다
      const target = Math.min(LIMIT_MS, now() - t0.current)
      while (simMs.current + STEP_MS <= target) {
        const h = heldRef.current
        const input = ((h.right ? 1 : 0) - (h.left ? 1 : 0)) as Input
        sim.current = step(sim.current, input, windAt(wind, simMs.current), STEP_MS / 1000)
        simMs.current += STEP_MS
        if (isOff(sim.current)) {
          closeTurn(simMs.current)
          return
        }
      }
      if (simMs.current >= LIMIT_MS) {
        closeTurn(LIMIT_MS)
        return
      }
      setView(sim.current)
      setShownMs(simMs.current)
    }, TICK_MS)
  }

  const hold = (side: Side, on: boolean) => {
    if (on && phaseRef.current !== 'running') return
    if (heldRef.current[side] === on) return
    heldRef.current = { ...heldRef.current, [side]: on }
    setHeld(heldRef.current)
  }

  const next = () => {
    if (phaseRef.current !== 'done') return
    if (idx + 1 >= order.length) {
      finish(records)
      return
    }
    setIdx(idx + 1)
    reset()
    setNote('')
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
  const key = (side: Side, label: string) => (
    <button
      type="button"
      className={'balance-key' + (held[side] ? ' balance-on' : '')}
      disabled={phase !== 'running'}
      onPointerDown={(e) => {
        try {
          e.currentTarget.setPointerCapture?.(e.pointerId)
        } catch {
          // 붙잡지 못해도 그대로 진행한다
        }
        hold(side, true)
      }}
      onPointerUp={() => hold(side, false)}
      onPointerCancel={() => hold(side, false)}
      onLostPointerCapture={() => hold(side, false)}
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
      <div className="rg-big" data-testid="balance-time">
        {(shownMs / 1000).toFixed(phase === 'done' ? 2 : 1)}초
      </div>
      <svg className="balance-view" viewBox="0 0 300 150" aria-hidden="true">
        <path className="balance-stand" d="M150 82 L132 132 L168 132 Z" />
        <path className="balance-ground" d="M96 133 H204" fill="none" />
        <g transform={`translate(150 80) rotate(${(view.angle * 180) / Math.PI})`} data-testid="balance-bar">
          <rect className="balance-bar" x={-HALF} y={-5} width={HALF * 2} height={10} rx={5} />
          <circle
            data-testid="balance-ball"
            cx={Math.max(-1.08, Math.min(1.08, view.x)) * HALF}
            cy={-5 - BALL_R}
            r={BALL_R}
            fill={piece.color}
          />
        </g>
      </svg>
      <div className="rg-note balance-wind" data-testid="balance-wind">
        {phase === 'running' ? (windAt(wind, shownMs) < 0 ? '← 바람' : '바람 →') : '바람이 막대를 밀어냄'}
      </div>
      <div className="balance-pad">
        {key('left', '왼쪽')}
        {key('right', '오른쪽')}
      </div>
      <div className="rg-note">{note}</div>
    </GameFrame>
  )
}
