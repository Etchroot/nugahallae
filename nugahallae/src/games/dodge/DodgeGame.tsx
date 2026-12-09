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
  FIELD_H,
  FIELD_W,
  MAX_MS,
  PLAYER_R,
  PLAYER_Y,
  ROCK_R,
  anyHit,
  clampPlayerX,
  makeRecord,
  makeRocks,
  recordText,
  rerollX,
  visibleRocks,
  whyText,
} from './logic'
import type { DodgeRecord, Rock } from './logic'
import './dodge.css'

const TICK_MS = 16
const RULE = '좌우로 끌어 돌 피하기. 빨리 맞으면 벌칙'
const KEY_STEP = 24

type Phase = 'ready' | 'running' | 'done'

const pct = (v: number, of: number) => `${(v / of) * 100}%`

export function DodgeGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  // 나오는 시각·속도는 한 번만 만들어 모두 같게, 가로 위치는 시작할 때마다 새로 뽑는다
  const [rocks, setRocks] = useState<Rock[]>(() => makeRocks(rng))
  const rocksRef = useRef(rocks)
  const [idx, setIdx] = useState(0)
  const [phase, setPhase] = useState<Phase>('ready')
  const [elapsed, setElapsed] = useState(0)
  const [px, setPx] = useState(FIELD_W / 2)
  const [records, setRecords] = useState<DodgeRecord[]>([])
  const [lastRec, setLastRec] = useState<DodgeRecord | null>(null)
  const phaseRef = useRef<Phase>('ready')
  const pxRef = useRef(FIELD_W / 2)
  const t0 = useRef(0)
  const dragging = useRef<number | null>(null)
  const interval = useRef<ReturnType<typeof setInterval> | null>(null)
  const { guard, prime } = useScreenGuard(now)

  const { ranked, overlay, finish } = useRecordFinish<DodgeRecord>({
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

  const movePlayer = (x: number) => {
    pxRef.current = clampPlayerX(x)
    setPx(pxRef.current)
  }

  const end = (ms: number, hit: boolean) => {
    stopTick()
    dragging.current = null
    playSfx(hit ? 'boom' : 'success')
    prime()
    const rec = makeRecord(order[idx], ms)
    setRecords((rs) => [...rs, rec])
    setLastRec(rec)
    setElapsed(rec.ms)
    setP('done')
  }
  const endRef = useRef(end)
  endRef.current = end

  /** 지금 시각 기준으로 충돌·시간 종료를 확인한다. 끝났으면 true */
  const check = (): boolean => {
    if (phaseRef.current !== 'running') return true
    const e = now() - t0.current
    if (anyHit(rocksRef.current, Math.min(e, MAX_MS), pxRef.current)) {
      endRef.current(e, true)
      return true
    }
    if (e >= MAX_MS) {
      endRef.current(MAX_MS, false)
      return true
    }
    setElapsed(e)
    return false
  }
  const checkRef = useRef(check)
  checkRef.current = check

  const start = () => {
    if (phaseRef.current !== 'ready') return
    setLastRec(null)
    setElapsed(0)
    rocksRef.current = rerollX(rocksRef.current, rng)
    setRocks(rocksRef.current)
    movePlayer(FIELD_W / 2)
    playSfx('goBeep')
    t0.current = now()
    setP('running')
    interval.current = setInterval(() => checkRef.current(), TICK_MS)
  }

  // 방향키로도 움직일 수 있다
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (phaseRef.current !== 'running') return
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
      e.preventDefault()
      pxRef.current = clampPlayerX(pxRef.current + (e.key === 'ArrowLeft' ? -KEY_STEP : KEY_STEP))
      setPx(pxRef.current)
      checkRef.current()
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
    movePlayer(toFieldX(e))
    check()
  }
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (phaseRef.current !== 'running' || dragging.current !== e.pointerId) return
    movePlayer(toFieldX(e))
    check()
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
    setLastRec(null)
    setElapsed(0)
    movePlayer(FIELD_W / 2)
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

  const shown = phase === 'ready' ? [] : visibleRocks(rocks, elapsed)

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
      {/* 시간은 무대 밖에 둬 돌에 가리지 않게 한다. 끝나면 가운데 기록과 겹치므로 비운다 */}
      <div className="dodge-time" data-testid="dodge-time">
        {phase === 'running' ? `${(elapsed / 1000).toFixed(1)}초` : ''}
      </div>
      <div
        className="dodge-field"
        data-testid="dodge-field"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onContextMenu={(e) => e.preventDefault()}
      >
        {shown.map((r) => (
          <div
            key={r.i}
            className="dodge-rock"
            data-testid="dodge-rock"
            style={{ left: pct(r.x, FIELD_W), top: pct(r.y, FIELD_H), width: pct(ROCK_R * 2, FIELD_W) }}
          />
        ))}
        <div
          className={'dodge-me' + (phase === 'done' && lastRec && lastRec.ms < MAX_MS ? ' dodge-out' : '')}
          data-testid="dodge-me"
          data-x={Math.round(px)}
          style={{
            left: pct(px, FIELD_W),
            top: pct(PLAYER_Y, FIELD_H),
            width: pct(PLAYER_R * 2, FIELD_W),
            background: piece.color,
          }}
        >
          {piece.emoji}
        </div>
        {phase === 'ready' && <div className="rg-note dodge-msg">동물을 좌우로 끌기</div>}
        {phase === 'done' && lastRec && (
          <div className="dodge-msg">
            <div className="rg-big">{(lastRec.ms / 1000).toFixed(2)}초</div>
            <div className="rg-note">{lastRec.ms >= MAX_MS ? '끝까지 버팀' : '돌에 맞음'}</div>
          </div>
        )}
      </div>
    </GameFrame>
  )
}
