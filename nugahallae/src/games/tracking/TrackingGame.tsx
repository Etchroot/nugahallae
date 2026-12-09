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
  DURATION_MS,
  EMPTY_TALLY,
  STAGE_H,
  STAGE_W,
  accumulate,
  isInside,
  isOver,
  makePath,
  makeRecord,
  recordText,
  targetAt,
  toLocal,
  whyText,
} from './logic'
import type { Point, Tally, TrackingRecord } from './logic'
import './tracking.css'

const RULE = '표적 놓치지 않기. 가장 짧으면 벌칙'
const TICK_MS = 16

/** ready → (시작) → wait: 첫 터치 대기 → run: 10초 → done */
type Phase = 'ready' | 'wait' | 'run' | 'done'

const pct = (v: number, whole: number) => `${(v / whole) * 100}%`

export function TrackingGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  // 표적이 가는 길은 사람마다 새로 뽑는다(앞사람 것을 보고 외울 수 없게). 빠르기 범위는 같아 난이도는 같다
  const [path, setPath] = useState(() => makePath(rng))
  const pathRef = useRef(path)
  const [idx, setIdx] = useState(0)
  const [phase, setPhase] = useState<Phase>('ready')
  const [t, setT] = useState(0)
  const [on, setOn] = useState(false)
  const [records, setRecords] = useState<TrackingRecord[]>([])
  const [lastRec, setLastRec] = useState<TrackingRecord | null>(null)
  const [retry, setRetry] = useState(false)
  const phaseRef = useRef<Phase>('ready')
  const idxRef = useRef(0)
  const fingerRef = useRef<Point | null>(null)
  const pointerId = useRef<number | null>(null)
  const t0 = useRef(0)
  const lastT = useRef(0)
  const tally = useRef<Tally>(EMPTY_TALLY)
  const interval = useRef<ReturnType<typeof setInterval> | null>(null)
  const stageRef = useRef<HTMLDivElement | null>(null)
  const { guard, prime } = useScreenGuard(now)

  const { ranked, overlay, finish } = useRecordFinish<TrackingRecord>({
    onFinish,
    rng,
    score: (r) => r.pct,
    worse: 'lower',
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

  const reset = () => {
    pointerId.current = null
    fingerRef.current = null
    tally.current = EMPTY_TALLY
    setT(0)
    setOn(false)
  }

  // 따라가는 도중 화면이 가려지면 그 시도는 버리고 같은 사람이 다시 한다
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState !== 'hidden') return
      if (phaseRef.current !== 'run' && phaseRef.current !== 'wait') return
      stopTick()
      reset()
      setRetry(true)
      setP('ready')
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  /** 직전 갱신부터 지금까지를 "직전 상태"로 더하고, 지금 상태를 다시 본다 */
  const tick = () => {
    if (phaseRef.current !== 'run') return
    const elapsed = now() - t0.current
    const wasInside = isInside(fingerRef.current, targetAt(pathRef.current, lastT.current))
    tally.current = accumulate(tally.current, elapsed - lastT.current, wasInside)
    lastT.current = elapsed
    if (isOver(tally.current)) {
      stopTick()
      const rec = makeRecord(order[idxRef.current], tally.current)
      playSfx('chime')
      prime()
      setRecords((rs) => [...rs, rec])
      setLastRec(rec)
      setT(DURATION_MS)
      setOn(false)
      pointerId.current = null
      fingerRef.current = null
      setP('done')
      return
    }
    setT(elapsed)
    setOn(isInside(fingerRef.current, targetAt(pathRef.current, elapsed)))
  }

  const start = () => {
    if (phaseRef.current !== 'ready') return
    playSfx('tapSoft')
    reset()
    setRetry(false)
    setLastRec(null)
    setP('wait')
  }

  const place = (e: ReactPointerEvent<HTMLDivElement>) => {
    // 손가락이 움직이기 전까지의 구간을 먼저 정산한 뒤 새 위치를 쓴다
    tick()
    if (phaseRef.current !== 'run') return
    fingerRef.current = toLocal(stageRef.current?.getBoundingClientRect(), e.clientX, e.clientY)
    setOn(isInside(fingerRef.current, targetAt(pathRef.current, lastT.current)))
  }

  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (phaseRef.current !== 'wait' && phaseRef.current !== 'run') return
    if (pointerId.current !== null) return
    pointerId.current = e.pointerId
    try {
      stageRef.current?.setPointerCapture?.(e.pointerId)
    } catch {
      /* 일부 환경은 캡처를 지원하지 않는다 */
    }
    if (phaseRef.current === 'wait') {
      t0.current = now()
      lastT.current = 0
      setP('run')
      interval.current = setInterval(tick, TICK_MS)
    }
    place(e)
  }
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (phaseRef.current !== 'run' || e.pointerId !== pointerId.current) return
    place(e)
  }
  const onUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== pointerId.current) return
    tick()
    pointerId.current = null
    fingerRef.current = null
    setOn(false)
  }

  const next = () => {
    if (phaseRef.current !== 'done') return
    if (idx + 1 >= order.length) {
      finish(records)
      return
    }
    idxRef.current = idx + 1
    setIdx(idx + 1)
    pathRef.current = makePath(rng)
    setPath(pathRef.current)
    setLastRec(null)
    reset()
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
  const target = targetAt(path, t)

  let note = '시작 누르고 표적에 손가락 올리기'
  if (retry) note = '다시 하기'
  if (phase === 'wait') note = '손가락을 대면 10초 시작'
  if (phase === 'run') note = on ? '그대로 따라가기' : '표적 위로 돌아가기'
  if (phase === 'done' && lastRec) note = `표적 위 시간 ${recordText(lastRec)}`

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
        className={
          'tracking-stage' + (phase === 'ready' ? ' tracking-idle' : '') + (on ? ' tracking-stage-on' : '')
        }
        data-testid="tracking-stage"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div
          className={'tracking-target' + (on ? ' tracking-on' : '')}
          data-testid="tracking-target"
          style={{ left: pct(target.x, STAGE_W), top: pct(target.y, STAGE_H) }}
        />
      </div>
      <div className="tracking-bar" aria-hidden="true">
        <div className="tracking-bar-fill" style={{ width: pct(t, DURATION_MS) }} />
      </div>
      <div className="rg-note">{note}</div>
    </GameFrame>
  )
}
