import { useEffect, useRef, useState } from 'react'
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
  LIMIT_MS,
  SHOTS,
  THROW_LOCK_MS,
  aimAt,
  distanceOf,
  makeRecord,
  makeSway,
  rephase,
  recordText,
  scoreOf,
  whyText,
} from './logic'
import type { DartRecord, Point, Sway } from './logic'
import './dart.css'

const TICK_MS = 16
const RULE = '세 발 합이 가장 낮으면 벌칙'
/** 과녁 그림의 반지름(SVG 단위) */
const R = 100
const RINGS = [10, 9, 8, 7, 6, 5, 4, 3, 2, 1]

type Phase = 'ready' | 'running' | 'done'
interface Pin extends Point {
  score: number
}

export function DartGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  const swayRef = useRef<Sway | null>(null)
  if (swayRef.current === null) swayRef.current = makeSway(rng)
  const [idx, setIdx] = useState(0)
  const [phase, setPhase] = useState<Phase>('ready')
  const [aim, setAim] = useState<Point>({ x: 0, y: 0 })
  const [pins, setPins] = useState<Pin[]>([])
  const [records, setRecords] = useState<DartRecord[]>([])
  const [note, setNote] = useState('')
  /** 남은 시간 비율(1 → 0) */
  const [left, setLeft] = useState(1)
  const phaseRef = useRef<Phase>('ready')
  const pinsRef = useRef<Pin[]>([])
  const t0 = useRef(0)
  const lastThrow = useRef(0)
  const interval = useRef<ReturnType<typeof setInterval> | null>(null)
  const { guard, prime } = useScreenGuard(now)

  const { ranked, overlay, finish } = useRecordFinish<DartRecord>({
    onFinish,
    rng,
    score: (r) => r.sum,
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

  const closeTurn = (timeout: boolean) => {
    stopTick()
    playSfx('record')
    prime()
    setRecords((rs) => [...rs, makeRecord(order[idx], pinsRef.current.map((p) => p.score))])
    setNote(timeout ? '시간 초과' : '')
    setP('done')
  }

  // 화면을 벗어나면 진행 중인 시도는 무효 → 같은 사람이 처음부터 다시
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState !== 'hidden' || phaseRef.current !== 'running') return
      stopTick()
      pinsRef.current = []
      setPins([])
      setNote('다시 하기')
      setP('ready')
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  const start = () => {
    if (phaseRef.current !== 'ready') return
    playSfx('goBeep')
    t0.current = now()
    lastThrow.current = 0
    pinsRef.current = []
    setPins([])
    setNote('')
    // 시작할 때마다 조준점의 출발 위치를 새로 뽑는다
    const sway = rephase(swayRef.current as Sway, rng)
    swayRef.current = sway
    setAim(aimAt(sway, 0))
    setLeft(1)
    setP('running')
    interval.current = setInterval(() => {
      const elapsed = now() - t0.current
      if (elapsed >= LIMIT_MS) {
        setLeft(0)
        closeTurn(true)
      } else {
        setAim(aimAt(sway, elapsed))
        setLeft(1 - elapsed / LIMIT_MS)
      }
    }, TICK_MS)
  }

  const throwDart = () => {
    if (phaseRef.current !== 'running') return
    const elapsed = now() - t0.current
    if (elapsed - lastThrow.current < THROW_LOCK_MS || elapsed >= LIMIT_MS) return
    lastThrow.current = elapsed
    const p = aimAt(swayRef.current as Sway, elapsed)
    const pin: Pin = { ...p, score: scoreOf(distanceOf(p)) }
    pinsRef.current = [...pinsRef.current, pin]
    setPins(pinsRef.current)
    setAim(p)
    playSfx('stopClick')
    if (pinsRef.current.length >= SHOTS) closeTurn(false)
  }

  const next = () => {
    if (phaseRef.current !== 'done') return
    if (idx + 1 >= order.length) {
      finish(records)
      return
    }
    setIdx(idx + 1)
    pinsRef.current = []
    setPins([])
    setNote('')
    setLeft(1)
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
  const sum = pins.reduce((a, p) => a + p.score, 0)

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
            key="throw"
            type="button"
            className="rg-btn rg-danger"
            onPointerDown={throwDart}
            onKeyDown={(e) => {
              if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
                e.preventDefault()
                throwDart()
              }
            }}
            onContextMenu={(e) => e.preventDefault()}
          >
            던지기
          </button>
        ) : (
          <NextButton key="next" last={isLast} onNext={guard(next)} />
        )
      }
    >
      <svg
        className="dart-board"
        viewBox="-110 -110 220 220"
        data-testid="dart-board"
        aria-hidden="true"
        onPointerDown={throwDart}
      >
        {RINGS.map((k) => (
          <circle key={k} r={(k * R) / 10} className={k % 2 === 0 ? 'dart-ring-a' : 'dart-ring-b'} />
        ))}
        <circle r={4} className="dart-bull" />
        {pins.map((p, i) => (
          <circle key={i} cx={p.x * R} cy={p.y * R} r={6} className="dart-pin" fill={piece.color} />
        ))}
        {phase === 'running' && (
          <g className="dart-aim" transform={`translate(${aim.x * R} ${aim.y * R})`} data-testid="dart-aim">
            <circle r={9} />
            <path d="M-15 0h8M7 0h8M0 -15v8M0 7v8" />
          </g>
        )}
      </svg>
      <div className="dart-bar" aria-hidden="true">
        <div
          className="dart-bar-fill"
          data-testid="dart-time"
          style={{ width: `${(phase === 'ready' ? 1 : left) * 100}%` }}
        />
      </div>
      <div className="dart-shots">
        {Array.from({ length: SHOTS }, (_, i) => (
          <span key={i} className={'dart-shot' + (pins[i] ? '' : ' dart-empty')} data-testid="dart-shot">
            {pins[i] ? pins[i].score : '-'}
          </span>
        ))}
      </div>
      <div className="rg-note">{phase === 'done' ? `${note ? note + ' · ' : ''}합계 ${sum}점` : note || (phase === 'ready' ? `${LIMIT_MS / 1000}초 안에 세 발` : '')}</div>
    </GameFrame>
  )
}
