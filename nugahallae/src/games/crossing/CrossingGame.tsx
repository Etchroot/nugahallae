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
  GOAL_ROW, LIMIT_MS, ROW_COUNT, carsAt, hitAtRow, makeLaneSets, makeRecord, recordText, scoreOf, whyText,
} from './logic'
import type { CrossingRecord } from './logic'
import './crossing.css'

const TICK_MS = 16
/** 차에 닿은 표시가 남는 시간 */
const BUMP_FLASH_MS = 400
/** 시작 탭의 더블탭이 곧바로 한 칸 가기로 처리되지 않게 하는 잠금 */
export const HOP_LOCK_MS = 200
const RULE = '차를 피해 건너기. 가장 느리면 벌칙'

type Phase = 'ready' | 'play' | 'done'

const rowTop = (row: number) => `${((GOAL_ROW - row) / ROW_COUNT) * 100}%`

export function CrossingGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  // 속도·간격은 모두 같고 차의 출발 위치만 사람마다 다르다
  const [laneSets] = useState(() => makeLaneSets(order.length, rng))
  const [idx, setIdx] = useState(0)
  const lanes = laneSets[Math.min(idx, laneSets.length - 1)]
  const [phase, setPhase] = useState<Phase>('ready')
  const [row, setRow] = useState(0)
  const [ms, setMs] = useState(0)
  const [bumpAt, setBumpAt] = useState<number | null>(null)
  const [records, setRecords] = useState<CrossingRecord[]>([])
  const [lastRec, setLastRec] = useState<CrossingRecord | null>(null)
  const phaseRef = useRef<Phase>('ready')
  const rowRef = useRef(0)
  const t0 = useRef(0)
  const interval = useRef<ReturnType<typeof setInterval> | null>(null)
  const { guard, prime } = useScreenGuard(now)

  const { ranked, overlay, finish } = useRecordFinish<CrossingRecord>({
    onFinish,
    rng,
    score: scoreOf,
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
  const setR = (r: number) => {
    rowRef.current = r
    setRow(r)
  }

  const end = (elapsed: number) => {
    if (phaseRef.current !== 'play') return
    stopTick()
    const rec = makeRecord(order[idx], elapsed, rowRef.current)
    playSfx(rec.left > 0 ? 'buzz' : 'record')
    prime()
    setMs(Math.min(LIMIT_MS, elapsed))
    setRecords((rs) => [...rs, rec])
    setLastRec(rec)
    setP('done')
  }

  /** 지금 서 있는 줄에서 차에 닿았으면 출발선으로 돌려보낸다 */
  const checkHit = (elapsed: number) => {
    if (!hitAtRow(lanes, rowRef.current, elapsed)) return
    playSfx('buzz', { gain: 0.6 })
    setBumpAt(elapsed)
    setR(0)
  }

  const start = () => {
    if (phaseRef.current !== 'ready') return
    setR(0)
    setMs(0)
    setBumpAt(null)
    setLastRec(null)
    playSfx('goBeep')
    t0.current = now()
    setP('play')
    interval.current = setInterval(() => {
      const elapsed = now() - t0.current
      if (elapsed >= LIMIT_MS) {
        end(LIMIT_MS)
        return
      }
      setMs(elapsed)
      checkHit(elapsed)
    }, TICK_MS)
  }

  const hop = () => {
    if (phaseRef.current !== 'play') return
    const elapsed = now() - t0.current
    if (elapsed < HOP_LOCK_MS) return
    if (elapsed >= LIMIT_MS) {
      end(LIMIT_MS)
      return
    }
    setMs(elapsed)
    setR(rowRef.current + 1)
    if (rowRef.current >= GOAL_ROW) {
      end(elapsed)
      return
    }
    playSfx('tapSoft')
    checkHit(elapsed)
  }

  const next = () => {
    if (phaseRef.current !== 'done') return
    if (idx + 1 >= order.length) {
      finish(records)
      return
    }
    setIdx(idx + 1)
    setR(0)
    setMs(0)
    setBumpAt(null)
    setLastRec(null)
    setP('ready')
  }

  if (ranked) {
    return (
      <GameFrame rule={RULE} overlay={overlay}>
        <RankList rows={ranked.map((r) => ({ piece: r.piece, text: recordText(r) }))} />
      </GameFrame>
    )
  }

  const piece: Piece = order[Math.min(idx, order.length - 1)]
  const isLast = idx + 1 >= order.length
  const bumped = phase === 'play' && bumpAt !== null && ms - bumpAt < BUMP_FLASH_MS

  return (
    <GameFrame
      rule={RULE}
      turn={piece}
      footer={
        phase === 'ready' ? (
          <button key="start" type="button" className="rg-btn" onClick={guard(start)}>
            시작
          </button>
        ) : phase === 'play' ? (
          <button
            key="hop"
            type="button"
            className="rg-btn"
            onPointerDown={hop}
            onKeyDown={(e) => {
              if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
                e.preventDefault()
                hop()
              }
            }}
            onContextMenu={(e) => e.preventDefault()}
          >
            한 칸 앞으로
          </button>
        ) : (
          <NextButton key="next" last={isLast} onNext={guard(next)} />
        )
      }
    >
      <div className="rg-note" data-testid="crossing-status">
        {phase === 'ready' && '길이나 아래 버튼을 누르면 한 칸 전진'}
        {phase === 'play' && (bumped ? '차에 닿음. 처음부터' : `${(ms / 1000).toFixed(1)}초`)}
        {phase === 'done' && lastRec && recordText(lastRec)}
      </div>
      <div
        className="crossing-road"
        data-testid="crossing-road"
        data-row={row}
        onPointerDown={hop}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div className="crossing-band crossing-side crossing-goal" style={{ top: rowTop(GOAL_ROW) }}>
          도착
        </div>
        {lanes.map((lane, i) => (
          <div key={i} className="crossing-band crossing-lane" style={{ top: rowTop(i + 1) }}>
            {carsAt(lane, phase === 'ready' ? 0 : ms).map((x, k) => (
              <span
                key={k}
                className={`crossing-car crossing-c${i % 3}`}
                data-testid="crossing-car"
                style={{ left: `${x * 100}%`, width: `${lane.carW * 100}%` }}
              />
            ))}
          </div>
        ))}
        <div className="crossing-band crossing-side" style={{ top: rowTop(0) }}>
          출발
        </div>
        <div
          className={'crossing-me' + (bumped ? ' crossing-bump' : '')}
          data-testid="crossing-me"
          style={{ top: rowTop(Math.min(row, GOAL_ROW)) }}
        >
          <span className="crossing-face" style={{ background: piece.color }}>
            {piece.emoji}
          </span>
        </div>
      </div>
    </GameFrame>
  )
}
