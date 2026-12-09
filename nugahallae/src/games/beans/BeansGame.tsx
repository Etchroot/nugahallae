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
import { BEAN_COUNT, LIMIT_MS, bowlSlot, homeOf, inBowl, makeRecord, recordText, scoreOf, whyText } from './logic'
import type { BeansRecord, Point } from './logic'
import './beans.css'

const TICK_MS = 100
const RULE = '콩을 그릇에 담기. 가장 적으면 벌칙'

type Phase = 'ready' | 'play' | 'done'

interface Drag extends Point {
  bean: number
  id: number
}

/** 콩마다 그릇에 담긴 순서(안 담겼으면 -1) */
const nonePlaced = () => Array.from({ length: BEAN_COUNT }, () => -1)

export function BeansGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  const [idx, setIdx] = useState(0)
  const [phase, setPhase] = useState<Phase>('ready')
  const [placed, setPlaced] = useState<number[]>(nonePlaced)
  const [drag, setDrag] = useState<Drag | null>(null)
  const [leftMs, setLeftMs] = useState(LIMIT_MS)
  const [records, setRecords] = useState<BeansRecord[]>([])
  const [lastRec, setLastRec] = useState<BeansRecord | null>(null)
  const phaseRef = useRef<Phase>('ready')
  const placedRef = useRef<number[]>(placed)
  const dragRef = useRef<Drag | null>(null)
  const tableRef = useRef<HTMLDivElement | null>(null)
  const t0 = useRef(0)
  const interval = useRef<ReturnType<typeof setInterval> | null>(null)
  const { guard, prime } = useScreenGuard(now)

  const { ranked, overlay, finish } = useRecordFinish<BeansRecord>({
    onFinish,
    rng,
    score: scoreOf,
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
  const setD = (d: Drag | null) => {
    dragRef.current = d
    setDrag(d)
  }
  const resetBeans = () => {
    placedRef.current = nonePlaced()
    setPlaced(placedRef.current)
    setD(null)
  }
  const countIn = () => placedRef.current.filter((n) => n >= 0).length

  const end = (ms: number) => {
    if (phaseRef.current !== 'play') return
    stopTick()
    setD(null)
    const rec = makeRecord(order[idx], countIn(), ms)
    playSfx('record')
    prime()
    setRecords((rs) => [...rs, rec])
    setLastRec(rec)
    setP('done')
  }

  const start = () => {
    if (phaseRef.current !== 'ready') return
    resetBeans()
    setLastRec(null)
    setLeftMs(LIMIT_MS)
    playSfx('goBeep')
    t0.current = now()
    setP('play')
    interval.current = setInterval(() => {
      const ms = now() - t0.current
      if (ms >= LIMIT_MS) end(LIMIT_MS)
      else setLeftMs(LIMIT_MS - ms)
    }, TICK_MS)
  }

  const pointOf = (e: ReactPointerEvent<HTMLElement>): Point | null => {
    const r = tableRef.current?.getBoundingClientRect()
    if (!r || !r.width || !r.height) return null
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }
  }

  const onBeanDown = (e: ReactPointerEvent<HTMLButtonElement>, bean: number) => {
    if (phaseRef.current !== 'play' || dragRef.current || placedRef.current[bean] >= 0) return
    const p = pointOf(e)
    if (!p) return
    try {
      tableRef.current?.setPointerCapture?.(e.pointerId)
    } catch {
      // 잡기가 안 되는 환경에서도 상 안에서는 그대로 끌린다
    }
    playSfx('tapSoft')
    setD({ bean, id: e.pointerId, ...p })
  }

  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = dragRef.current
    if (phaseRef.current !== 'play' || !d || d.id !== e.pointerId) return
    const p = pointOf(e)
    if (p) setD({ ...d, ...p })
  }

  const onUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = dragRef.current
    if (!d || d.id !== e.pointerId) return
    const p = pointOf(e) ?? d
    setD(null)
    if (phaseRef.current !== 'play' || !inBowl(p)) return
    const nextPlaced = [...placedRef.current]
    nextPlaced[d.bean] = countIn()
    placedRef.current = nextPlaced
    setPlaced(nextPlaced)
    playSfx('pop')
    if (countIn() >= BEAN_COUNT) end(now() - t0.current)
  }

  const onCancel = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.id === e.pointerId) setD(null)
  }

  const next = () => {
    if (phaseRef.current !== 'done') return
    if (idx + 1 >= order.length) {
      finish(records)
      return
    }
    resetBeans()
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
  const count = placed.filter((n) => n >= 0).length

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
      <div className="rg-note" data-testid="beans-status">
        {phase === 'ready' && '10초 안에 콩을 그릇으로 끌기'}
        {phase === 'play' && `${count}개 · 남은 시간 ${(leftMs / 1000).toFixed(1)}초`}
        {phase === 'done' && lastRec && recordText(lastRec)}
      </div>
      <div
        className="beans-table"
        data-testid="beans-table"
        ref={tableRef}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onCancel}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div className="beans-plate" />
        <div className="beans-bowl" data-testid="beans-bowl" />
        {placed.map((n, i) => {
          const dragging = drag?.bean === i
          const p = dragging ? drag : n >= 0 ? bowlSlot(n) : homeOf(i)
          return (
            <button
              key={i}
              type="button"
              tabIndex={-1}
              aria-label={`콩 ${i + 1}`}
              data-testid="beans-bean"
              data-in={n >= 0 ? 'true' : 'false'}
              className={'beans-bean' + (dragging ? ' beans-drag' : '') + (n >= 0 ? ' beans-in' : '')}
              style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }}
              onPointerDown={(e) => onBeanDown(e, i)}
            >
              <span className="beans-dot" style={{ background: piece.color }} />
            </button>
          )
        })}
      </div>
    </GameFrame>
  )
}
