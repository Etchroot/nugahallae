import { useEffect, useRef, useState } from 'react'
import type { GameProps } from '../types'
import { defaultRng } from '../../domain/rng'
import type { Rng } from '../../domain/rng'
import { playSfx } from '../../platform/sound'
import { GameFrame } from '../shared/GameFrame'
import { useLoseFinish } from '../shared/useLoseFinish'
import { useScreenGuard } from '../shared/useScreenGuard'
import { PAIRS, lapOf, limitFor, pickPair } from './logic'
import './chosung.css'

const TICK_MS = 50
const RULE = '초성에 맞는 두 글자 낱말 말하기. 못 말하면 벌칙'

type Phase = 'ready' | 'play'

export function ChosungGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  const n = order.length
  const [pair, setPair] = useState(() => pickPair(rng))
  const [phase, setPhase] = useState<Phase>('ready')
  const [turns, setTurns] = useState(0)
  const [left, setLeft] = useState(1)
  const phaseRef = useRef<Phase>('ready')
  const turnsRef = useRef(0)
  const t0 = useRef(0)
  const interval = useRef<ReturnType<typeof setInterval> | null>(null)
  const { overlay, lose, done, isDone } = useLoseFinish(onFinish)
  const { guard } = useScreenGuard(now)

  const stop = () => {
    if (interval.current !== null) clearInterval(interval.current)
    interval.current = null
  }
  useEffect(
    () => () => {
      if (interval.current !== null) clearInterval(interval.current)
    },
    [],
  )

  // 틱 횟수가 아니라 now() 기준 경과 시간으로 판정한다
  const tick = () => {
    if (phaseRef.current !== 'play' || isDone()) return
    const limit = limitFor(lapOf(turnsRef.current, n))
    const elapsed = now() - t0.current
    if (elapsed >= limit) {
      stop()
      setLeft(0)
      lose(order[turnsRef.current % n], '시간 초과', 'buzz')
      return
    }
    setLeft(1 - elapsed / limit)
  }
  const tickRef = useRef(tick)
  tickRef.current = tick

  const begin = () => {
    if (phaseRef.current !== 'ready') return
    phaseRef.current = 'play'
    setPhase('play')
    t0.current = now()
    setLeft(1)
    playSfx('goBeep')
    interval.current = setInterval(() => tickRef.current(), TICK_MS)
  }

  const swap = () => {
    if (phaseRef.current !== 'ready') return
    setPair((p) => pickPair(rng, p))
    playSfx('cardFlip')
  }

  const said = () => {
    // 틱이 아직 안 돌았어도 시간이 이미 다 됐으면 넘어가지 않는다
    tick()
    if (phaseRef.current !== 'play' || isDone()) return
    turnsRef.current += 1
    setTurns(turnsRef.current)
    t0.current = now()
    setLeft(1)
    playSfx('pop')
  }

  const wrong = () => {
    if (phaseRef.current !== 'play' || isDone()) return
    stop()
    lose(order[turnsRef.current % n], '틀린 말', 'buzz')
  }

  const piece = order[turns % n]
  const limitSec = limitFor(lapOf(turns, n)) / 1000

  return (
    <GameFrame
      rule={RULE}
      turn={piece}
      turnSuffix={phase === 'ready' ? '부터 시작' : '차례'}
      overlay={overlay}
      footer={
        phase === 'ready' ? (
          <div className="chosung-actions">
            <button type="button" className="rg-btn" onClick={guard(begin)}>
              시작
            </button>
            <button type="button" className="rg-btn rg-sub" onClick={swap}>
              초성 바꾸기
            </button>
          </div>
        ) : (
          <div className="chosung-actions">
            <button type="button" className="rg-btn" disabled={done} onClick={guard(said)}>
              말했음 · 다음 사람
            </button>
            <button type="button" className="rg-btn rg-sub" disabled={done} onClick={guard(wrong)}>
              틀린 말
            </button>
          </div>
        )
      }
    >
      <div className="rg-card">
        <span className="chosung-pair" data-testid="chosung-pair">
          {PAIRS[pair]}
        </span>
      </div>
      <div className="chosung-bar" aria-hidden="true">
        <div
          className={'chosung-fill' + (left < 0.3 ? ' chosung-low' : '')}
          data-testid="chosung-fill"
          style={{ width: `${Math.max(0, left) * 100}%` }}
        />
      </div>
      <p className="rg-note">
        {phase === 'ready'
          ? '첫 제한 시간 8초 · 바퀴마다 1초 단축'
          : `말하면 누르기 · 제한 시간 ${limitSec}초 · 이미 나온 말 금지`}
      </p>
    </GameFrame>
  )
}
