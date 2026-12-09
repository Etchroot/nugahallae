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
  BASKET_HALF,
  BASKET_Y,
  DURATION_MS,
  FIELD_H,
  FIELD_W,
  FRUITS,
  ITEM_R,
  clampBasketX,
  isCaught,
  landTime,
  makeDrops,
  recordText,
  scoreOf,
  visibleDrops,
  whyText,
} from './logic'
import type { CatchRecord } from './logic'
import './catch.css'

const TICK_MS = 16
const RULE = '과일은 받고 돌은 피하기. 가장 낮으면 벌칙'
const KEY_STEP = 24

type Phase = 'ready' | 'running' | 'done'

const pct = (v: number, of: number) => `${(v / of) * 100}%`

export function CatchGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  // 낙하 일정은 한 번만 만들어 모두에게 똑같이 쓴다
  const [drops] = useState(() => makeDrops(rng))
  const [idx, setIdx] = useState(0)
  const [phase, setPhase] = useState<Phase>('ready')
  const [elapsed, setElapsed] = useState(0)
  const [bx, setBx] = useState(FIELD_W / 2)
  const [score, setScore] = useState(0)
  const [records, setRecords] = useState<CatchRecord[]>([])
  const phaseRef = useRef<Phase>('ready')
  const bxRef = useRef(FIELD_W / 2)
  const scoreRef = useRef(0)
  /** 이미 판정한 낙하물 수(일정은 닿는 시각 순이 아니므로 번호 집합으로 관리) */
  const judged = useRef(new Set<number>())
  const caught = useRef(new Set<number>())
  const t0 = useRef(0)
  const dragging = useRef<number | null>(null)
  const interval = useRef<ReturnType<typeof setInterval> | null>(null)
  const { guard, prime } = useScreenGuard(now)

  const { ranked, overlay, finish } = useRecordFinish<CatchRecord>({
    onFinish,
    rng,
    score: (r) => r.n,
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

  const moveBasket = (x: number) => {
    bxRef.current = clampBasketX(x)
    setBx(bxRef.current)
  }

  /** 바구니 높이에 닿은 것들을 지금 바구니 위치로 판정한다 */
  const judge = (e: number) => {
    drops.forEach((d, i) => {
      if (judged.current.has(i) || landTime(d) > e) return
      judged.current.add(i)
      if (!isCaught(d, bxRef.current)) return
      caught.current.add(i)
      scoreRef.current += scoreOf(d)
      playSfx(d.kind === 'fruit' ? 'pop' : 'buzz')
    })
    setScore(scoreRef.current)
  }

  const step = () => {
    if (phaseRef.current !== 'running') return
    const e = Math.min(now() - t0.current, DURATION_MS)
    judge(e)
    setElapsed(e)
    if (e < DURATION_MS) return
    stopTick()
    dragging.current = null
    playSfx('record')
    prime()
    setRecords((rs) => [...rs, { piece: order[idx], n: scoreRef.current }])
    setP('done')
  }
  const stepRef = useRef(step)
  stepRef.current = step

  const start = () => {
    if (phaseRef.current !== 'ready') return
    judged.current = new Set()
    caught.current = new Set()
    scoreRef.current = 0
    setScore(0)
    setElapsed(0)
    moveBasket(FIELD_W / 2)
    playSfx('goBeep')
    t0.current = now()
    setP('running')
    interval.current = setInterval(() => stepRef.current(), TICK_MS)
  }

  // 방향키로도 움직일 수 있다
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (phaseRef.current !== 'running') return
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
      e.preventDefault()
      bxRef.current = clampBasketX(bxRef.current + (e.key === 'ArrowLeft' ? -KEY_STEP : KEY_STEP))
      setBx(bxRef.current)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const toFieldX = (e: ReactPointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    if (r.width <= 0) return e.clientX
    return ((e.clientX - r.left) / r.width) * FIELD_W
  }
  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (phaseRef.current !== 'running' || dragging.current !== null) return
    dragging.current = e.pointerId
    e.currentTarget.setPointerCapture?.(e.pointerId)
    step() // 옮기기 전 위치로 먼저 판정
    if (phaseRef.current === 'running') moveBasket(toFieldX(e))
  }
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (phaseRef.current !== 'running' || dragging.current !== e.pointerId) return
    step()
    if (phaseRef.current === 'running') moveBasket(toFieldX(e))
  }
  const onUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (dragging.current === e.pointerId) dragging.current = null
  }

  const next = () => {
    if (phaseRef.current !== 'done') return
    if (idx + 1 >= order.length) {
      finish(records)
      return
    }
    setIdx(idx + 1)
    setScore(0)
    setElapsed(0)
    moveBasket(FIELD_W / 2)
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

  const shown = phase === 'running' ? visibleDrops(drops, elapsed, caught.current) : []
  const left = Math.max(0, Math.ceil((DURATION_MS - elapsed) / 1000))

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
      {/* 남은 시간·점수는 무대 밖 한 줄: 떨어지는 과일과 겹치지 않는다 */}
      <div className="catch-info" data-testid="catch-info">
        <span>남은 시간 {left}초</span>
        <span data-testid="catch-score">{score}점</span>
      </div>
      <div
        className="catch-field"
        data-testid="catch-field"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onContextMenu={(e) => e.preventDefault()}
      >
        {shown.map((s) => (
          <div
            key={s.i}
            className={'catch-item' + (s.drop.kind === 'rock' ? ' catch-rock' : '')}
            data-testid={s.drop.kind === 'rock' ? 'catch-rock' : 'catch-fruit'}
            style={{ left: pct(s.x, FIELD_W), top: pct(s.y, FIELD_H), width: pct(ITEM_R * 2, FIELD_W) }}
          >
            {s.drop.kind === 'fruit' ? FRUITS[s.drop.look] : null}
          </div>
        ))}
        <div
          className="catch-basket"
          data-testid="catch-basket"
          data-x={Math.round(bx)}
          style={{
            left: pct(bx, FIELD_W),
            top: pct(BASKET_Y, FIELD_H),
            width: pct(BASKET_HALF * 2, FIELD_W),
          }}
        />
        {phase === 'ready' && <div className="rg-note catch-msg">바구니를 좌우로 끌기</div>}
        {phase === 'done' && (
          <div className="catch-msg">
            <div className="rg-big">{score}점</div>
          </div>
        )}
      </div>
    </GameFrame>
  )
}
