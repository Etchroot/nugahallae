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
  CELL_COUNT, LIMIT_MS, cellAt, cellsOnPath, makeRecord, makeStains, recordText, scoreOf, whyText,
} from './logic'
import type { WipeRecord } from './logic'
import './wipe.css'

const TICK_MS = 100
const RULE = '얼룩 다 지우기. 가장 느리면 벌칙'

type Phase = 'ready' | 'play' | 'done'

const allDirty = () => Array.from({ length: CELL_COUNT }, () => false)

export function WipeGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  // 모든 사람이 같은 창문 — 판마다 한 번만 만든다
  const [stains] = useState(() => makeStains(rng))
  const [idx, setIdx] = useState(0)
  const [phase, setPhase] = useState<Phase>('ready')
  const [clean, setClean] = useState<boolean[]>(allDirty)
  const [elapsed, setElapsed] = useState(0)
  const [records, setRecords] = useState<WipeRecord[]>([])
  const [lastRec, setLastRec] = useState<WipeRecord | null>(null)
  const phaseRef = useRef<Phase>('ready')
  const cleanRef = useRef<boolean[]>(clean)
  const t0 = useRef(0)
  const lastPt = useRef<{ id: number; x: number; y: number } | null>(null)
  const interval = useRef<ReturnType<typeof setInterval> | null>(null)
  const { guard, prime } = useScreenGuard(now)

  const { ranked, overlay, finish } = useRecordFinish<WipeRecord>({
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

  const end = (ms: number) => {
    if (phaseRef.current !== 'play') return
    stopTick()
    lastPt.current = null
    const left = cleanRef.current.filter((c) => !c).length
    const rec = makeRecord(order[idx], ms, left)
    playSfx(left > 0 ? 'buzz' : 'record')
    prime()
    setRecords((rs) => [...rs, rec])
    setLastRec(rec)
    setP('done')
  }

  const start = () => {
    if (phaseRef.current !== 'ready') return
    cleanRef.current = allDirty()
    setClean(cleanRef.current)
    setLastRec(null)
    setElapsed(0)
    playSfx('goBeep')
    t0.current = now()
    setP('play')
    interval.current = setInterval(() => {
      const ms = now() - t0.current
      if (ms >= LIMIT_MS) end(LIMIT_MS)
      else setElapsed(ms)
    }, TICK_MS)
  }

  const wipe = (cells: number[]) => {
    const fresh = cells.filter((c) => c >= 0 && !cleanRef.current[c])
    if (fresh.length === 0) return
    const nextClean = [...cleanRef.current]
    for (const c of fresh) nextClean[c] = true
    cleanRef.current = nextClean
    setClean(nextClean)
    if (nextClean.every(Boolean)) end(now() - t0.current)
  }

  const pointOf = (e: ReactPointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    if (!r.width || !r.height) return null
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }
  }

  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (phaseRef.current !== 'play' || lastPt.current) return
    const p = pointOf(e)
    if (!p) return
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId)
    } catch {
      // 잡기가 안 되는 환경에서도 창문 안에서는 그대로 문질러진다
    }
    lastPt.current = { id: e.pointerId, ...p }
    wipe([cellAt(p.x, p.y)])
  }

  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const last = lastPt.current
    if (phaseRef.current !== 'play' || !last || last.id !== e.pointerId) return
    const p = pointOf(e)
    if (!p) return
    lastPt.current = { id: last.id, ...p }
    wipe(cellsOnPath(last.x, last.y, p.x, p.y))
  }

  const onUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (lastPt.current?.id === e.pointerId) lastPt.current = null
  }

  const next = () => {
    if (phaseRef.current !== 'done') return
    if (idx + 1 >= order.length) {
      finish(records)
      return
    }
    cleanRef.current = allDirty()
    setClean(cleanRef.current)
    setIdx(idx + 1)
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
  const left = clean.filter((c) => !c).length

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
      <div className="rg-note" data-testid="wipe-status">
        {phase === 'ready' && '시작 누르고 창문 문지르기'}
        {phase === 'play' && `남은 얼룩 ${left}칸 · ${(elapsed / 1000).toFixed(1)}초`}
        {phase === 'done' && lastRec && recordText(lastRec)}
      </div>
      <div className="wipe-frame">
        <div
          className="wipe-pane"
          data-testid="wipe-pane"
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onContextMenu={(e) => e.preventDefault()}
        >
          {clean.map((c, i) => (
            <div key={i} className={`wipe-cell wipe-s${stains[i]}` + (c ? ' wipe-clean' : '')} />
          ))}
        </div>
      </div>
    </GameFrame>
  )
}
