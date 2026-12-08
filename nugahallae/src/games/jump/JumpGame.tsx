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
  FIELD_H,
  FIELD_W,
  GROUND_Y,
  JUMP_MS,
  OBSTACLES,
  OBSTACLE_H,
  OBSTACLE_W,
  PLAYER_X,
  anyHit,
  clearedCount,
  jumpHeight,
  makeArrivals,
  recordText,
  visibleObstacles,
  whyText,
} from './logic'
import type { JumpRecord } from './logic'
import './jump.css'

const TICK_MS = 16
const RULE = '눌러서 뛰어넘기. 가장 적게 넘으면 벌칙'
/** 그림으로 보이는 내 동물 크기(단위) */
const ME_SIZE = 30

type Phase = 'ready' | 'running' | 'done'

const pct = (v: number, of: number) => `${(v / of) * 100}%`

export function JumpGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  // 장애물 간격은 한 번만 만들어 모두에게 똑같이 쓴다
  const [arrivals] = useState(() => makeArrivals(rng))
  const [idx, setIdx] = useState(0)
  const [phase, setPhase] = useState<Phase>('ready')
  const [elapsed, setElapsed] = useState(0)
  const [cleared, setCleared] = useState(0)
  const [records, setRecords] = useState<JumpRecord[]>([])
  const [lastRec, setLastRec] = useState<JumpRecord | null>(null)
  const phaseRef = useRef<Phase>('ready')
  const t0 = useRef(0)
  /** 마지막으로 뛴 시각(시작 기준 ms) */
  const jumpAt = useRef<number | null>(null)
  const interval = useRef<ReturnType<typeof setInterval> | null>(null)
  const { guard, prime } = useScreenGuard(now)

  const { ranked, overlay, finish } = useRecordFinish<JumpRecord>({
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

  const heightAt = (e: number) => jumpHeight(jumpAt.current === null ? null : e - jumpAt.current)

  const end = (e: number, n: number, hit: boolean) => {
    stopTick()
    playSfx(hit ? 'buzz' : 'success')
    prime()
    const rec: JumpRecord = { piece: order[idx], n }
    setRecords((rs) => [...rs, rec])
    setLastRec(rec)
    setCleared(n)
    setElapsed(e)
    setP('done')
  }

  const step = () => {
    if (phaseRef.current !== 'running') return
    const e = now() - t0.current
    const n = clearedCount(arrivals, e)
    if (anyHit(arrivals, e, heightAt(e))) {
      end(e, n, true)
      return
    }
    if (n >= OBSTACLES) {
      end(e, OBSTACLES, false)
      return
    }
    setCleared(n)
    setElapsed(e)
  }
  const stepRef = useRef(step)
  stepRef.current = step

  const start = () => {
    if (phaseRef.current !== 'ready') return
    jumpAt.current = null
    setLastRec(null)
    setCleared(0)
    setElapsed(0)
    playSfx('goBeep')
    t0.current = now()
    setP('running')
    interval.current = setInterval(() => stepRef.current(), TICK_MS)
  }

  const jump = () => {
    if (phaseRef.current !== 'running') return
    const e = now() - t0.current
    // 공중에서는 다시 뛸 수 없다
    if (jumpAt.current !== null && e - jumpAt.current < JUMP_MS) return
    step()
    if (phaseRef.current !== 'running') return
    jumpAt.current = e
    playSfx('whoosh')
  }
  const jumpRef = useRef(jump)
  jumpRef.current = jump

  // 스페이스·위쪽 방향키로도 뛸 수 있다
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (phaseRef.current !== 'running' || e.repeat) return
      if (e.key !== ' ' && e.key !== 'ArrowUp') return
      e.preventDefault()
      jumpRef.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const next = () => {
    if (phaseRef.current !== 'done') return
    if (idx + 1 >= order.length) {
      finish(records)
      return
    }
    setIdx(idx + 1)
    jumpAt.current = null
    setLastRec(null)
    setCleared(0)
    setElapsed(0)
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

  const height = phase === 'ready' ? 0 : heightAt(elapsed)
  const shown = phase === 'ready' ? [] : visibleObstacles(arrivals, elapsed)
  const groundH = FIELD_H - GROUND_Y

  return (
    <GameFrame
      rule={RULE}
      turn={piece}
      footer={
        phase === 'ready' ? (
          <button key="start" type="button" className="rg-btn" onClick={guard(start)}>
            시작
          </button>
        ) : phase === 'running' ? (
          <button
            key="jump"
            type="button"
            className="rg-btn rg-danger"
            onPointerDown={jump}
            onContextMenu={(e) => e.preventDefault()}
          >
            점프
          </button>
        ) : (
          <NextButton key="next" last={isLast} onNext={guard(next)} />
        )
      }
    >
      <div className="jump-count">
        넘은 개수
        <b data-testid="jump-count">{cleared}</b>/ {OBSTACLES}
      </div>
      <div
        className="jump-field"
        data-testid="jump-field"
        onPointerDown={jump}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div className="jump-ground" style={{ height: pct(groundH, FIELD_H) }} />
        {shown.map((o) => (
          <div
            key={o.i}
            className="jump-obstacle"
            data-testid="jump-obstacle"
            style={{
              left: pct(o.x, FIELD_W),
              bottom: pct(groundH, FIELD_H),
              width: pct(OBSTACLE_W, FIELD_W),
              height: pct(OBSTACLE_H, FIELD_H),
            }}
          />
        ))}
        <div
          className={'jump-me' + (phase === 'done' && lastRec && lastRec.n < OBSTACLES ? ' jump-out' : '')}
          data-testid="jump-me"
          data-height={Math.round(height)}
          style={{
            left: pct(PLAYER_X, FIELD_W),
            bottom: pct(groundH + height, FIELD_H),
            width: pct(ME_SIZE, FIELD_W),
            background: piece.color,
          }}
        >
          {piece.emoji}
        </div>
      </div>
      <div className="rg-note">
        {phase === 'ready'
          ? '장애물이 오면 눌러서 뛰기'
          : phase === 'done' && lastRec
            ? lastRec.n >= OBSTACLES
              ? '모두 넘음'
              : '부딪힘'
            : ''}
      </div>
    </GameFrame>
  )
}
