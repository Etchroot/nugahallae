import { useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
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
  CX,
  CY,
  RADIUS,
  ROUNDS,
  START_ANGLE,
  VIEW_H,
  VIEW_W,
  angleFromPoint,
  errorOf,
  makeRecord,
  makeTargets,
  recordText,
  tipOf,
  toLocal,
  whyText,
} from './logic'
import type { AngleRecord } from './logic'
import './angle.css'

const RULE = '바늘을 그 각도로. 오차가 크면 벌칙'

type Phase = 'ready' | 'aim' | 'shown'

export function AngleGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  // 사람마다 새 문제(두 개씩). 앞사람 정답 선을 봐도 베낄 수 없다
  const [targetsByPlayer] = useState(() => order.map(() => makeTargets(rng)))
  const [idx, setIdx] = useState(0)
  const [phase, setPhase] = useState<Phase>('ready')
  const [round, setRound] = useState(0)
  const [angle, setAngle] = useState(START_ANGLE)
  const [errs, setErrs] = useState<number[]>([])
  const [records, setRecords] = useState<AngleRecord[]>([])
  const phaseRef = useRef<Phase>('ready')
  const dragId = useRef<number | null>(null)
  const svgRef = useRef<SVGSVGElement | null>(null)
  const { guard } = useScreenGuard(now)

  const { ranked, overlay, finish } = useRecordFinish<AngleRecord>({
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

  const start = () => {
    if (phaseRef.current !== 'ready') return
    playSfx('tapSoft')
    setP('aim')
  }

  const aimAt = (e: ReactPointerEvent<SVGSVGElement>) => {
    const p = toLocal(svgRef.current?.getBoundingClientRect(), e.clientX, e.clientY)
    setAngle(angleFromPoint(p.x, p.y))
  }
  const onDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (phaseRef.current !== 'aim' || dragId.current !== null) return
    dragId.current = e.pointerId
    try {
      svgRef.current?.setPointerCapture?.(e.pointerId)
    } catch {
      /* 일부 환경은 캡처를 지원하지 않는다 */
    }
    aimAt(e)
  }
  const onMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (phaseRef.current !== 'aim' || e.pointerId !== dragId.current) return
    aimAt(e)
  }
  const onUp = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (e.pointerId === dragId.current) dragId.current = null
  }

  const confirm = () => {
    if (phaseRef.current !== 'aim') return
    dragId.current = null
    const nextErrs = [...errs, errorOf(angle, targetsByPlayer[idx][round])]
    setErrs(nextErrs)
    if (nextErrs.length >= ROUNDS) setRecords((rs) => [...rs, makeRecord(order[idx], nextErrs)])
    playSfx('stopClick')
    setP('shown')
  }

  const nextRound = () => {
    if (phaseRef.current !== 'shown' || round + 1 >= ROUNDS) return
    setRound(round + 1)
    setAngle(START_ANGLE)
    setP('aim')
  }

  const next = () => {
    if (phaseRef.current !== 'shown' || round + 1 < ROUNDS) return
    if (idx + 1 >= order.length) {
      finish(records)
      return
    }
    setIdx(idx + 1)
    setRound(0)
    setErrs([])
    setAngle(START_ANGLE)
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
  const target = targetsByPlayer[Math.min(idx, order.length - 1)][round]
  const tip = tipOf(angle)
  const answer = tipOf(target)

  let note = '시작 시 목표 각도 표시'
  if (phase === 'aim') note = `${round + 1}번째 문제 · 굵은 선이 0도`
  if (phase === 'shown') {
    const err = errs[errs.length - 1] ?? 0
    note = lastRound
      ? `오차 ${err.toFixed(1)}도 · ${recordText(makeRecord(piece, errs))}`
      : `오차 ${err.toFixed(1)}도`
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
        ) : phase === 'aim' ? (
          <button key="confirm" type="button" className="rg-btn" onClick={guard(confirm)}>
            확정
          </button>
        ) : lastRound ? (
          <NextButton key="next" last={isLast} onNext={guard(next)} />
        ) : (
          <button key="round" type="button" className="rg-btn" onClick={guard(nextRound)}>
            다음 문제
          </button>
        )
      }
    >
      <div className="rg-big" data-testid="angle-target">
        {phase === 'ready' ? '?' : `${target}도`}
      </div>
      <svg
        ref={svgRef}
        className={'angle-dial' + (phase === 'ready' ? ' angle-idle' : '')}
        data-testid="angle-dial"
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        role="img"
        aria-label="눈금 없는 반원과 바늘"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onContextMenu={(e) => e.preventDefault()}
      >
        <path
          className="angle-arc"
          d={`M ${CX - RADIUS} ${CY} A ${RADIUS} ${RADIUS} 0 0 1 ${CX + RADIUS} ${CY} Z`}
        />
        <line className="angle-floor" x1={CX - RADIUS} y1={CY} x2={CX} y2={CY} />
        <line className="angle-zero" x1={CX} y1={CY} x2={CX + RADIUS} y2={CY} />
        {phase === 'shown' && (
          <line
            className="angle-answer"
            data-testid="angle-answer"
            x1={CX}
            y1={CY}
            x2={answer.x}
            y2={answer.y}
          />
        )}
        <line
          className="angle-needle"
          data-testid="angle-needle"
          x1={CX}
          y1={CY}
          x2={tip.x}
          y2={tip.y}
          style={{ stroke: piece.color }}
        />
        <circle className="angle-knob" cx={tip.x} cy={tip.y} r={13} style={{ fill: piece.color }} />
        <circle className="angle-pivot" cx={CX} cy={CY} r={7} />
      </svg>
      <div className="rg-note">{note}</div>
    </GameFrame>
  )
}
