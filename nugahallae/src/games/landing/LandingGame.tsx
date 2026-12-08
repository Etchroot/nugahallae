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
import { FUEL_SEC, TOP, initialLander, recordText, stepLander, whyText } from './logic'
import type { Lander, LandingRecord } from './logic'
import './landing.css'

const TICK_MS = 16
/** 화면이 멈췄다 돌아와도 한 번에 크게 건너뛰지 않게 한다(초) */
const MAX_DT = 0.1
const RULE = '꾹 눌러 살살 착륙. 세게 닿으면 벌칙'

type Phase = 'ready' | 'play' | 'done'

export function LandingGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  const [idx, setIdx] = useState(0)
  const [phase, setPhase] = useState<Phase>('ready')
  const [view, setView] = useState<Lander>(initialLander)
  const [burn, setBurn] = useState(false)
  const [records, setRecords] = useState<LandingRecord[]>([])
  const [lastRec, setLastRec] = useState<LandingRecord | null>(null)
  const phaseRef = useRef<Phase>('ready')
  const sim = useRef<Lander>(initialLander())
  const thrust = useRef(false)
  const lastT = useRef(0)
  const interval = useRef<ReturnType<typeof setInterval> | null>(null)
  const { guard, prime } = useScreenGuard(now)

  const { ranked, overlay, finish } = useRecordFinish<LandingRecord>({
    onFinish,
    rng,
    score: (r) => r.speed,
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

  const press = (on: boolean) => {
    if (phaseRef.current !== 'play') return
    thrust.current = on
    setBurn(on)
  }

  // 손가락이 버튼 밖에서 떨어져도 분사가 멈추게 한다
  useEffect(() => {
    const release = () => {
      thrust.current = false
      setBurn(false)
    }
    window.addEventListener('pointerup', release)
    window.addEventListener('pointercancel', release)
    window.addEventListener('blur', release)
    return () => {
      window.removeEventListener('pointerup', release)
      window.removeEventListener('pointercancel', release)
      window.removeEventListener('blur', release)
    }
  }, [])

  const tick = () => {
    const t = now()
    const dt = Math.min(MAX_DT, (t - lastT.current) / 1000)
    lastT.current = t
    const s = stepLander(sim.current, thrust.current, dt)
    sim.current = s
    setView(s)
    if (!s.landed) return
    stopTick()
    thrust.current = false
    setBurn(false)
    playSfx('record')
    prime()
    const rec: LandingRecord = { piece: order[idx], speed: s.impact }
    setRecords((rs) => [...rs, rec])
    setLastRec(rec)
    setP('done')
  }

  const start = () => {
    if (phaseRef.current !== 'ready') return
    sim.current = initialLander()
    thrust.current = false
    lastT.current = now()
    setView(sim.current)
    setBurn(false)
    setLastRec(null)
    playSfx('goBeep')
    setP('play')
    interval.current = setInterval(tick, TICK_MS)
  }

  const next = () => {
    if (phaseRef.current !== 'done') return
    if (idx + 1 >= order.length) {
      finish(records)
      return
    }
    setIdx(idx + 1)
    setLastRec(null)
    setView(initialLander())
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
  const fuelRate = view.fuel / FUEL_SEC
  const flame = burn && view.fuel > 0 && phase === 'play'

  let footer = null
  if (phase === 'ready') {
    footer = (
      <button key="start" type="button" className="rg-btn" onClick={guard(start)}>
        시작
      </button>
    )
  } else if (phase === 'play') {
    footer = (
      <button
        key="burn"
        type="button"
        className="rg-btn rg-danger landing-hold"
        onPointerDown={() => press(true)}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
            e.preventDefault()
            press(true)
          }
        }}
        onKeyUp={() => press(false)}
        onContextMenu={(e) => e.preventDefault()}
      >
        꾹 눌러 분사
      </button>
    )
  } else {
    footer = <NextButton key="next" last={isLast} onNext={guard(next)} />
  }

  return (
    <GameFrame rule={RULE} turn={piece} footer={footer}>
      <div
        className="landing-sky"
        data-testid="landing-sky"
        onPointerDown={() => press(true)}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div
          className="landing-ship"
          data-testid="landing-ship"
          style={{ top: `calc((100% - 68px) * ${(1 - view.y / TOP).toFixed(4)})` }}
          aria-hidden="true"
        >
          <svg viewBox="0 0 44 56">
            {flame ? <path className="landing-flame" d="M15 40h14l-7 16z" /> : null}
            <path d="M10 40 4 48M34 40l6 8" stroke="var(--pl-text-2)" strokeWidth="3" strokeLinecap="round" />
            <rect x="8" y="10" width="28" height="30" rx="10" fill={piece.color} />
            <circle cx="22" cy="23" r="6" fill="var(--pl-surface)" />
          </svg>
        </div>
        <div className="landing-ground" />
      </div>
      <div className="landing-fuel">
        <span>연료</span>
        <div className="landing-fuel-track">
          <div
            className={'landing-fuel-fill' + (fuelRate < 0.25 ? ' landing-empty' : '')}
            data-testid="landing-fuel"
            style={{ width: `${(fuelRate * 100).toFixed(1)}%` }}
          />
        </div>
      </div>
      <div className="rg-note" data-testid="landing-note">
        {lastRec
          ? `닿은 ${recordText(lastRec)}`
          : phase === 'play'
            ? `속도 ${Math.max(0, view.v).toFixed(1)}`
            : '시작하면 바로 낙하'}
      </div>
    </GameFrame>
  )
}
