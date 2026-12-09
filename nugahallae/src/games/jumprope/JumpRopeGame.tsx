import { useEffect, useRef, useState } from 'react'
import type { GameProps } from '../types'
import { defaultRng } from '../../domain/rng'
import type { Rng } from '../../domain/rng'
import { playSfx } from '../../platform/sound'
import { GameFrame } from '../shared/GameFrame'
import { PlayerTiles } from '../shared/PlayerTiles'
import { useLoseFinish } from '../shared/useLoseFinish'
import { useScreenGuard } from '../shared/useScreenGuard'
import {
  COUNT_STEP_MS,
  beatAt,
  caughtOf,
  closeAt,
  inWindow,
  periodOf,
  pickOne,
  ropePhase,
  windowOf,
} from './logic'
import './jumprope.css'

const TICK_MS = 16
const RULE = '줄이 바닥에 올 때 누르기. 걸리면 벌칙'
const CX = 150
const CY = 70
const R = 54

type Phase = 'ready' | 'count' | 'play'

/** 줄 위치(0~1)를 그림 좌표로. 0이 바닥 */
function ropeXY(phase: number): { x: number; y: number } {
  const a = phase * Math.PI * 2
  return { x: CX - R * Math.sin(a), y: CY + R * Math.cos(a) }
}

export function JumpRopeGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  const n = order.length
  const [phase, setPhase] = useState<Phase>('ready')
  const [cd, setCd] = useState(3)
  const [elapsed, setElapsed] = useState(0)
  const [lap, setLap] = useState(0)
  // 이번 바퀴에 넘은 사람 / 구간 밖에서 누른 사람 (화면 표시용 복사본)
  const [marks, setMarks] = useState<{ jumped: number[]; fouled: number[] }>({ jumped: [], fouled: [] })
  const phaseRef = useRef<Phase>('ready')
  const lapRef = useRef(0)
  const jumped = useRef(new Set<number>())
  const fouled = useRef(new Set<number>())
  const beeped = useRef(-1)
  const t0 = useRef(0)
  const interval = useRef<ReturnType<typeof setInterval> | null>(null)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const { overlay, lose, done, isDone } = useLoseFinish(onFinish)
  const { guard } = useScreenGuard(now)

  const stop = () => {
    if (interval.current !== null) clearInterval(interval.current)
    interval.current = null
  }
  useEffect(() => {
    const list = timers.current
    return () => {
      list.forEach(clearTimeout)
      list.length = 0
      if (interval.current !== null) clearInterval(interval.current)
    }
  }, [])

  const setP = (p: Phase) => {
    phaseRef.current = p
    setPhase(p)
  }
  const showMarks = () => setMarks({ jumped: [...jumped.current], fouled: [...fouled.current] })

  /** 시각 at까지 지나간 바퀴를 판정한다. 프레임 수가 아니라 now() 기준 */
  const settle = (at: number) => {
    if (phaseRef.current !== 'play' || isDone()) return
    const t = at - t0.current
    while (t > closeAt(lapRef.current)) {
      const caught = caughtOf(n, jumped.current, fouled.current)
      if (caught.length > 0) {
        stop()
        setElapsed(closeAt(lapRef.current))
        // 안 눌러서 걸린 사람도 칸에 표시한다
        setMarks({ jumped: [...jumped.current].filter((i) => !caught.includes(i)), fouled: caught })
        lose(order[pickOne(caught, rng)], caught.length > 1 ? '줄에 걸림 (걸린 사람 중 무작위)' : '줄에 걸림')
        return
      }
      lapRef.current += 1
      jumped.current.clear()
      setLap(lapRef.current)
      showMarks()
    }
    if (t >= beatAt(lapRef.current) && beeped.current < lapRef.current) {
      beeped.current = lapRef.current
      playSfx('tick')
    }
    setElapsed(t)
  }
  const settleRef = useRef(settle)
  settleRef.current = settle

  const begin = () => {
    if (phaseRef.current !== 'ready') return
    setCd(3)
    playSfx('countBeep')
    setP('count')
    const later = (fn: () => void, ms: number) => timers.current.push(setTimeout(fn, ms))
    later(() => {
      setCd(2)
      playSfx('countBeep')
    }, COUNT_STEP_MS)
    later(() => {
      setCd(1)
      playSfx('countBeep')
    }, COUNT_STEP_MS * 2)
    later(() => {
      t0.current = now()
      setElapsed(0)
      playSfx('goBeep')
      setP('play')
      interval.current = setInterval(() => settleRef.current(now()), TICK_MS)
    }, COUNT_STEP_MS * 3)
  }

  const onTileDown = (i: number, at: number) => {
    if (phaseRef.current !== 'play') return
    settle(at)
    if (isDone()) return
    if (fouled.current.has(i)) return
    // 줄이 파란 구간 한가운데에서 출발하므로, 출발 직후 구간을 벗어나기 전의 누름은 무시한다
    if (lapRef.current === 0 && at - t0.current < windowOf(0)) return
    if (inWindow(at - t0.current, lapRef.current)) {
      if (jumped.current.has(i)) return
      jumped.current.add(i)
      playSfx('pop')
    } else {
      // 구간 밖에서 누르면 걸린다. 같은 바퀴에 걸린 사람을 모아 바퀴가 끝날 때 한 명을 정한다
      fouled.current.add(i)
      playSfx('tapSoft')
    }
    showMarks()
  }

  const dot = ropeXY(phase === 'play' ? ropePhase(elapsed) : 0)
  const half = (windowOf(lap) / periodOf(lap)) * Math.PI * 2
  const zx = R * Math.sin(half)
  const zy = CY + R * Math.cos(half)
  const hit = phase === 'play' && inWindow(elapsed, lap)

  let guide = '줄이 파란 구간을 지날 때 누르기'
  if (phase === 'ready') guide = '모두 자기 칸에 손가락 준비'
  else if (phase === 'count') guide = '곧 시작'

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
      <svg className="jumprope-scene" viewBox="0 0 300 160" aria-hidden="true">
        <circle className="jumprope-track" cx={CX} cy={CY} r={R} />
        <path className="jumprope-zone" d={`M ${CX - zx} ${zy} A ${R} ${R} 0 0 0 ${CX + zx} ${zy}`} />
        <circle className="jumprope-dot" data-testid="jumprope-dot" cx={dot.x} cy={dot.y} r={9} />
        {phase === 'count' ? (
          <text className="jumprope-count" data-testid="jumprope-count" x={CX} y={CY}>
            {cd}
          </text>
        ) : null}
        <text className={'jumprope-now' + (hit ? ' jumprope-hit' : '')} x={CX} y={152}>
          지금
        </text>
      </svg>
      <p className="rg-note" data-testid="jumprope-laps">
        {phase === 'play' ? `${lap}번 넘음` : ' '}
      </p>
      <PlayerTiles
        order={order}
        now={now}
        onTileDown={onTileDown}
        disabled={() => phase !== 'play' || done}
        renderStatus={(i) => (marks.fouled.includes(i) ? '걸림' : marks.jumped.includes(i) ? '넘음' : '')}
      />
    </GameFrame>
  )
}
