import { useEffect, useRef, useState } from 'react'
import type { GameProps } from '../types'
import { defaultRng } from '../../domain/rng'
import type { Rng } from '../../domain/rng'
import { playSfx } from '../../platform/sound'
import { GameFrame } from '../shared/GameFrame'
import { PlayerTiles } from '../shared/PlayerTiles'
import { useLoseFinish } from '../shared/useLoseFinish'
import { useScreenGuard } from '../shared/useScreenGuard'
import { judgePress, limitFor, planRound, runnerAngle, seatAngle } from './logic'
import type { Round } from './logic'
import './towel.css'

const TICK_MS = 16
const RULE = '내 뒤에 수건 놓이면 누르기. 늦으면 벌칙'
const CX = 150
const CY = 82
/** 앉은 자리, 수건, 도는 길의 타원 반지름 */
const SEAT = { rx: 92, ry: 46 }
const CLOTH = { rx: 118, ry: 62 }
const PATH = { rx: 136, ry: 74 }

type Phase = 'ready' | 'walk' | 'towel'

function at(e: { rx: number; ry: number }, angle: number) {
  return { x: CX + e.rx * Math.cos(angle), y: CY + e.ry * Math.sin(angle) }
}

export function TowelGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  const n = order.length
  const [phase, setPhase] = useState<Phase>('ready')
  const [angle, setAngle] = useState(() => seatAngle(0, n))
  const [target, setTarget] = useState<number | null>(null)
  const [passed, setPassed] = useState<number | null>(null)
  const [round, setRound] = useState(0)
  const phaseRef = useRef<Phase>('ready')
  const roundRef = useRef(0)
  const plan = useRef<Round | null>(null)
  /** 판이 시작된 시각 / 수건이 놓인 시각 */
  const t0 = useRef(0)
  const t1 = useRef(0)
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

  const setP = (p: Phase) => {
    phaseRef.current = p
    setPhase(p)
  }

  const startRound = (from: number, when: number) => {
    plan.current = planRound(n, from, rng)
    t0.current = when
    setTarget(null)
    setAngle(from)
    setP('walk')
  }

  /** 제한 시간이 지났으면 수건이 놓인 사람이 벌칙 */
  const checkTimeout = (when: number) => {
    const p = plan.current
    if (phaseRef.current !== 'towel' || !p || isDone()) return
    if (when - t1.current > limitFor(roundRef.current)) {
      stop()
      lose(order[p.target], '수건 놓침')
    }
  }

  const tick = () => {
    const p = plan.current
    if (!p || isDone()) return
    const t = now()
    if (phaseRef.current === 'walk') {
      const elapsed = t - t0.current
      if (elapsed < p.walk) {
        setAngle(runnerAngle(p, elapsed))
        return
      }
      // 화면에 수건이 보이는 순간부터 제한 시간을 잰다
      t1.current = t
      setAngle(runnerAngle(p, p.walk))
      setTarget(p.target)
      setPassed(null)
      playSfx('whoosh')
      setP('towel')
      return
    }
    checkTimeout(t)
  }
  const tickRef = useRef(tick)
  tickRef.current = tick

  const begin = () => {
    if (phaseRef.current !== 'ready') return
    playSfx('goBeep')
    startRound(seatAngle(0, n), now())
    interval.current = setInterval(() => tickRef.current(), TICK_MS)
  }

  const onTileDown = (i: number, when: number) => {
    const p = plan.current
    if (phaseRef.current === 'ready' || !p || isDone()) return
    checkTimeout(when)
    if (isDone()) return
    const towelOn = phaseRef.current === 'towel'
    if (judgePress(i, towelOn, p.target) === 'foul') {
      stop()
      lose(order[i], '잘못 누름')
      return
    }
    playSfx('success')
    roundRef.current += 1
    setRound(roundRef.current)
    setPassed(i)
    startRound(seatAngle(p.target, n), when)
  }

  const runner = at(PATH, angle)
  const cloth = target === null ? null : at(CLOTH, seatAngle(target, n))

  let guide = '내 뒤에 수건 놓일 때만 누르기'
  if (phase === 'ready') guide = '둘러앉아 자기 칸에 손가락 준비'

  return (
    <GameFrame
      rule={RULE}
      guide={guide}
      overlay={overlay}
      footer={
        phase === 'ready' ? (
          <button type="button" className="rg-btn" onClick={guard(begin)}>
            시작
          </button>
        ) : null
      }
    >
      <svg className="towel-scene" viewBox="0 0 300 164" aria-hidden="true">
        <ellipse className="towel-path" cx={CX} cy={CY} rx={PATH.rx} ry={PATH.ry} />
        {order.map((p, i) => {
          const s = at(SEAT, seatAngle(i, n))
          return (
            <g key={p.id}>
              <circle cx={s.x} cy={s.y} r={15} fill={p.color} />
              <text className="towel-face" x={s.x} y={s.y}>
                {p.emoji}
              </text>
            </g>
          )
        })}
        {cloth ? (
          <rect
            className="towel-cloth"
            data-testid="towel-cloth"
            x={cloth.x - 9}
            y={cloth.y - 6}
            width={18}
            height={12}
            rx={3}
          />
        ) : null}
        <circle className="towel-runner" data-testid="towel-runner" cx={runner.x} cy={runner.y} r={7} />
        {/* 잡은 횟수는 원 한가운데 빈 곳에 적어 그림 자리를 넓힌다 */}
        <text className="towel-round" data-testid="towel-round" x={CX} y={CY}>
          {phase === 'ready' ? '' : `${round}번 잡음`}
        </text>
      </svg>
      <PlayerTiles
        order={order}
        now={now}
        onTileDown={onTileDown}
        disabled={() => phase === 'ready' || done}
        renderStatus={(i) => (i === target ? '수건' : i === passed ? '통과' : '')}
      />
    </GameFrame>
  )
}
