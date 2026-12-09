import { useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import type { GameProps } from '../types'
import { defaultRng } from '../../domain/rng'
import type { Rng } from '../../domain/rng'
import { playSfx } from '../../platform/sound'
import { GameFrame } from '../shared/GameFrame'
import { NextButton } from '../shared/NextButton'
import { RankList } from '../shared/RankList'
import { useRecordFinish } from '../shared/useRecordFinish'
import { useScreenGuard } from '../shared/useScreenGuard'
import {
  ATTEMPTS,
  OUT,
  TARGET,
  V_MIN,
  flickSpeed,
  isOut,
  makeRecord,
  missOf,
  missText,
  recordText,
  slideAt,
  slideMs,
  stopDistance,
  whyText,
} from './logic'
import type { CurlingRecord } from './logic'
import './curling.css'

const TICK_MS = 16
const RULE = '점선 넘으면 길 밖. 과녁에서 가장 멀면 벌칙'
/** 화면 크기를 잴 수 없을 때 쓰는 길 길이(px) */
const FALLBACK_LANE_PX = 400

type Phase = 'aim' | 'slide' | 'rest'

export function CurlingGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  const [idx, setIdx] = useState(0)
  const [phase, setPhase] = useState<Phase>('aim')
  const [pos, setPos] = useState(0)
  const [gone, setGone] = useState(false)
  const [tries, setTries] = useState<number[]>([])
  const [records, setRecords] = useState<CurlingRecord[]>([])
  const [note, setNote] = useState('')
  const phaseRef = useRef<Phase>('aim')
  const triesRef = useRef<number[]>([])
  const down = useRef<{ id: number; y: number; t: number } | null>(null)
  const track = useRef<HTMLDivElement | null>(null)
  const interval = useRef<ReturnType<typeof setInterval> | null>(null)
  const { guard, prime } = useScreenGuard(now)

  const { ranked, overlay, finish } = useRecordFinish<CurlingRecord>({
    onFinish,
    rng,
    score: (r) => r.best,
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

  const launch = (v0: number) => {
    const t0 = now()
    const total = slideMs(v0)
    playSfx('whoosh')
    setNote('')
    setP('slide')
    interval.current = setInterval(() => {
      const elapsed = now() - t0
      if (elapsed < total) {
        setPos(slideAt(v0, elapsed))
        return
      }
      // 멈출 자리는 처음 속도로 이미 정해져 있다
      stopTick()
      const out = isOut(v0)
      setPos(out ? 1.06 : stopDistance(v0))
      setGone(out)
      playSfx(out ? 'buzz' : 'stopClick')
      prime()
      triesRef.current = [...triesRef.current, missOf(v0)]
      setTries(triesRef.current)
      if (triesRef.current.length >= ATTEMPTS) {
        setRecords((rs) => [...rs, makeRecord(order[idx], triesRef.current)])
      }
      setP('rest')
    }, TICK_MS)
  }

  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (phaseRef.current !== 'aim' || down.current) return
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId)
    } catch {
      // 붙잡지 못해도 그대로 진행한다
    }
    down.current = { id: e.pointerId, y: e.clientY, t: now() }
  }
  const onUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = down.current
    if (!d || d.id !== e.pointerId) return
    down.current = null
    if (phaseRef.current !== 'aim') return
    const lanePx = track.current?.getBoundingClientRect().height || FALLBACK_LANE_PX
    const v0 = flickSpeed(d.y - e.clientY, now() - d.t, lanePx)
    if (v0 < V_MIN) {
      setNote('위로 조금 더 세게 밀기')
      return
    }
    launch(v0)
  }
  const onCancel = () => {
    down.current = null
  }

  const again = () => {
    if (phaseRef.current !== 'rest' || triesRef.current.length >= ATTEMPTS) return
    setPos(0)
    setGone(false)
    setNote('')
    setP('aim')
  }

  const next = () => {
    if (phaseRef.current !== 'rest' || triesRef.current.length < ATTEMPTS) return
    if (idx + 1 >= order.length) {
      finish(records)
      return
    }
    setIdx(idx + 1)
    triesRef.current = []
    setTries([])
    setPos(0)
    setGone(false)
    setNote('')
    setP('aim')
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
  const finished = tries.length >= ATTEMPTS
  const best = tries.length ? Math.min(...tries) : OUT

  return (
    <GameFrame
      rule={RULE}
      turn={piece}
      footer={
        phase !== 'rest' ? null : finished ? (
          <NextButton key="next" last={isLast} onNext={guard(next)} />
        ) : (
          <button key="again" type="button" className="rg-btn" onClick={guard(again)}>
            한 번 더
          </button>
        )
      }
    >
      <div
        className="curling-lane"
        data-testid="curling-lane"
        onPointerDown={onDown}
        onPointerUp={onUp}
        onPointerCancel={onCancel}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div className="curling-track" ref={track}>
          <div className="curling-end" />
          <div className="curling-end-label">넘으면 길 밖</div>
          {[1, 2, 3].map((k) => (
            <div key={k} className={`curling-ring curling-ring-${k}`} style={{ bottom: `${TARGET * 100}%` }} />
          ))}
          <div
            className={'curling-stone' + (gone ? ' curling-gone' : '')}
            data-testid="curling-stone"
            data-pos={pos.toFixed(3)}
            style={{ bottom: `${pos * 100}%`, background: piece.color }}
          />
        </div>
      </div>
      <div className="curling-tries" data-testid="curling-tries">
        {tries.map((m, i) => `${i + 1}번째 ${missText(m)}`).join(' · ')}
      </div>
      <div className="rg-note" data-testid="curling-note">
        {finished
          ? best >= OUT
            ? '두 번 다 길 밖'
            : `기록: 과녁에서 ${best.toFixed(1)}칸`
          : phase === 'aim'
            ? note || (tries.length ? '한 번 더. 세기 조절해서 밀기' : '돌을 위로 가볍게 밀기')
            : ''}
      </div>
    </GameFrame>
  )
}
