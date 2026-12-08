import { useEffect, useRef, useState } from 'react'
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
  DWELL_MS,
  LIMIT_MS,
  STAGE_H,
  STAGE_W,
  distance,
  isOnTreasure,
  makeRecord,
  recordText,
  ringOpacity,
  ringSize,
  toLocal,
  treasureFor,
  whyText,
} from './logic'
import type { Point, TreasureRecord } from './logic'
import './treasure.css'

const RULE = '원이 커지는 쪽으로 이동. 가장 늦으면 벌칙'
const TICK_MS = 16

/** ready → (시작) → wait: 첫 터치 대기 → hunt: 시간 재는 중 → done */
type Phase = 'ready' | 'wait' | 'hunt' | 'done'

const pct = (v: number, whole: number) => `${(v / whole) * 100}%`

export function TreasureGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  const [idx, setIdx] = useState(0)
  const [phase, setPhase] = useState<Phase>('ready')
  const [treasure, setTreasure] = useState<Point>(() => treasureFor(rng))
  const [finger, setFinger] = useState<Point | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const [records, setRecords] = useState<TreasureRecord[]>([])
  const [lastRec, setLastRec] = useState<TreasureRecord | null>(null)
  const [retry, setRetry] = useState(false)
  const phaseRef = useRef<Phase>('ready')
  const treasureRef = useRef(treasure)
  const fingerRef = useRef<Point | null>(null)
  const pointerId = useRef<number | null>(null)
  const t0 = useRef(0)
  /** 보물 위에 올라선 시각. 벗어나거나 손을 떼면 null */
  const onSince = useRef<number | null>(null)
  const interval = useRef<ReturnType<typeof setInterval> | null>(null)
  const stageRef = useRef<HTMLDivElement | null>(null)
  const idxRef = useRef(0)
  const { guard, prime } = useScreenGuard(now)

  const { ranked, overlay, finish } = useRecordFinish<TreasureRecord>({
    onFinish,
    rng,
    score: (r) => r.ms,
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

  const dropFinger = () => {
    pointerId.current = null
    fingerRef.current = null
    onSince.current = null
    setFinger(null)
  }

  // 찾는 도중 화면이 가려지면 그 시도는 버리고, 보물을 옮긴 뒤 같은 사람이 다시 한다
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState !== 'hidden') return
      if (phaseRef.current !== 'hunt' && phaseRef.current !== 'wait') return
      stopTick()
      dropFinger()
      const moved = treasureFor(rng)
      treasureRef.current = moved
      setTreasure(moved)
      setElapsed(0)
      setRetry(true)
      setP('ready')
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
    // rng는 고정 함수로 본다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const settle = (ms: number, found: boolean) => {
    stopTick()
    const rec = makeRecord(order[idxRef.current], ms, found)
    playSfx(found ? 'success' : 'buzz')
    prime()
    setRecords((rs) => [...rs, rec])
    setLastRec(rec)
    setElapsed(rec.ms)
    dropFinger()
    setP('done')
  }

  const tick = () => {
    if (phaseRef.current !== 'hunt') return
    const t = now()
    if (onSince.current !== null && t - onSince.current >= DWELL_MS) {
      // 머문 시간이 다 찬 순간을 찾은 시각으로 본다
      settle(Math.min(LIMIT_MS, onSince.current + DWELL_MS - t0.current), true)
      return
    }
    if (t - t0.current >= LIMIT_MS) {
      settle(LIMIT_MS, false)
      return
    }
    setElapsed(t - t0.current)
  }

  const place = (e: ReactPointerEvent<HTMLDivElement>) => {
    const p = toLocal(stageRef.current?.getBoundingClientRect(), e.clientX, e.clientY)
    fingerRef.current = p
    setFinger(p)
    if (isOnTreasure(p, treasureRef.current)) {
      if (onSince.current === null) onSince.current = now()
    } else {
      onSince.current = null
    }
  }

  const start = () => {
    if (phaseRef.current !== 'ready') return
    playSfx('tapSoft')
    setRetry(false)
    setLastRec(null)
    setElapsed(0)
    setP('wait')
  }

  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (phaseRef.current !== 'wait' && phaseRef.current !== 'hunt') return
    if (pointerId.current !== null) return
    pointerId.current = e.pointerId
    try {
      stageRef.current?.setPointerCapture?.(e.pointerId)
    } catch {
      /* 일부 환경은 캡처를 지원하지 않는다 */
    }
    if (phaseRef.current === 'wait') {
      t0.current = now()
      setP('hunt')
      interval.current = setInterval(tick, TICK_MS)
    }
    place(e)
  }
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (phaseRef.current !== 'hunt' || e.pointerId !== pointerId.current) return
    place(e)
  }
  const onUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== pointerId.current) return
    dropFinger()
  }

  const next = () => {
    if (phaseRef.current !== 'done') return
    if (idx + 1 >= order.length) {
      finish(records)
      return
    }
    const moved = treasureFor(rng)
    treasureRef.current = moved
    setTreasure(moved)
    idxRef.current = idx + 1
    setIdx(idx + 1)
    setLastRec(null)
    setElapsed(0)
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
  const dist = finger ? distance(finger, treasure) : 0
  const size = ringSize(dist)

  let note = '시작 누르고 화면에 손가락 대기'
  if (retry) note = '다시 하기'
  if (phase === 'wait') note = '손가락을 대면 시간 시작'
  if (phase === 'hunt') note = `${(elapsed / 1000).toFixed(1)}초`
  if (phase === 'done' && lastRec) note = lastRec.found ? `찾음 · ${recordText(lastRec)}` : '30초 지남. 보물은 여기'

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
      <div
        ref={stageRef}
        className={'treasure-stage' + (phase === 'ready' ? ' treasure-idle' : '')}
        data-testid="treasure-stage"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onContextMenu={(e) => e.preventDefault()}
      >
        {phase === 'done' && (
          <div
            className="treasure-spot"
            data-testid="treasure-spot"
            style={{ left: pct(treasure.x, STAGE_W), top: pct(treasure.y, STAGE_H) }}
          >
            💎
          </div>
        )}
        {finger && phase === 'hunt' && (
          <div
            className="treasure-ring"
            data-testid="treasure-ring"
            style={{
              left: pct(finger.x, STAGE_W),
              top: pct(finger.y, STAGE_H),
              width: size,
              height: size,
              background: piece.color,
              opacity: ringOpacity(dist),
            }}
          />
        )}
      </div>
      <div className="rg-note">{note}</div>
    </GameFrame>
  )
}
