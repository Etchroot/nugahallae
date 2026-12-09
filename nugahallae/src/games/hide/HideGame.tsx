import { useEffect, useRef, useState } from 'react'
import type { GameProps } from '../types'
import { defaultRng } from '../../domain/rng'
import type { Rng } from '../../domain/rng'
import { playSfx } from '../../platform/sound'
import { GameFrame } from '../shared/GameFrame'
import { PassGate } from '../shared/PassGate'
import { useLoseFinish } from '../shared/useLoseFinish'
import { useScreenGuard } from '../shared/useScreenGuard'
import { OPEN_MS, SPOTS, openOrder, seek } from './logic'
import type { SeekPlan } from './logic'
import './hide.css'

const RULE = '술래가 처음 찾은 사람이 벌칙'

type Phase = 'gate' | 'pick' | 'ready' | 'seek'

export function HideGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  const n = order.length
  const [phase, setPhase] = useState<Phase>('gate')
  const [turn, setTurn] = useState(0)
  const [picks, setPicks] = useState<number[]>([])
  const [plan, setPlan] = useState<SeekPlan | null>(null)
  const [opened, setOpened] = useState(0)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const { overlay, lose } = useLoseFinish(onFinish)
  const { guard } = useScreenGuard(now)

  useEffect(() => {
    const list = timers.current
    return () => list.forEach(clearTimeout)
  }, [])

  const choose = (spot: number) => {
    if (phase !== 'pick') return
    const next = [...picks, spot]
    setPicks(next)
    playSfx('tapSoft')
    if (next.length < n) {
      setTurn(turn + 1)
      setPhase('gate')
      return
    }
    // 마지막 사람만 화면을 보고 있으므로, 모두 모인 뒤 버튼으로 술래를 출발시킨다
    setPhase('ready')
  }

  const startSeek = () => {
    if (phase !== 'ready') return
    const p = seek(picks, openOrder(rng), rng)
    setPlan(p)
    setPhase('seek')
    playSfx('goBeep')
    for (let step = 1; step <= p.foundStep; step++) {
      timers.current.push(
        setTimeout(() => {
          setOpened(step)
          if (step < p.foundStep) {
            playSfx('cardFlip')
            return
          }
          lose(order[p.loser], p.hiders.length > 1 ? '들킴 (같이 숨은 사람 중 무작위)' : '들킴')
        }, OPEN_MS * step),
      )
    }
  }

  if (phase === 'gate') {
    return (
      <GameFrame rule={RULE}>
        <PassGate piece={order[turn]} onReady={guard(() => setPhase('pick'))} />
      </GameFrame>
    )
  }

  if (phase === 'pick') {
    return (
      <GameFrame rule={RULE} turn={order[turn]} turnSuffix="몰래 숨기">
        <div className="hide-spots">
          {SPOTS.map((spot, i) => (
            <button key={spot.name} type="button" className="hide-spot hide-pick" onClick={guard(() => choose(i))}>
              <span className="hide-art" aria-hidden="true">
                {spot.emoji}
              </span>
              <span className="hide-name">{spot.name}</span>
            </button>
          ))}
        </div>
        <p className="rg-note">같은 곳에 여럿이 숨기 가능</p>
      </GameFrame>
    )
  }

  const openedSpots = plan ? plan.sequence.slice(0, opened) : []
  const found = plan !== null && opened >= plan.foundStep
  return (
    <GameFrame
      rule={RULE}
      guide={phase === 'ready' ? '모두 함께 보기' : found ? '찾음' : '술래가 한 곳씩 열기'}
      overlay={overlay}
      footer={
        phase === 'ready' ? (
          <button type="button" className="rg-btn" data-click onClick={guard(startSeek)}>
            술래 출발
          </button>
        ) : null
      }
    >
      <div className="hide-spots" data-testid="hide-spots">
        {SPOTS.map((spot, i) => {
          const isOpen = openedSpots.includes(i)
          const hit = found && plan.spot === i
          return (
            <div
              key={spot.name}
              className={'hide-spot' + (isOpen ? (hit ? ' hide-hit' : ' hide-empty') : '')}
              data-testid={`hide-spot-${i}`}
            >
              <span className="hide-art" aria-hidden="true">
                {hit ? plan.hiders.map((h) => order[h].emoji).join('') : spot.emoji}
              </span>
              <span className="hide-name">{spot.name}</span>
              <span className="hide-state">{isOpen ? (hit ? '여기 있음' : '아무도 없음') : ''}</span>
            </div>
          )
        })}
      </div>
    </GameFrame>
  )
}
