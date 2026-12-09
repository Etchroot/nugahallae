import { useEffect, useRef, useState } from 'react'
import type { GameProps } from '../types'
import { defaultRng } from '../../domain/rng'
import type { Rng } from '../../domain/rng'
import { playSfx } from '../../platform/sound'
import { GameFrame } from '../shared/GameFrame'
import { PlayerTiles } from '../shared/PlayerTiles'
import { useLoseFinish } from '../shared/useLoseFinish'
import { useScreenGuard } from '../shared/useScreenGuard'
import { GOAL, LIMIT_MS, WARN_MS, awayMs, judgeTimeout, lookMs, remaining, step } from './logic'
import './mugunghwa.css'

const RULE = '돌아볼 때 누르면 세 칸 뒤로'

type Phase = 'ready' | 'play' | 'done'
type Eye = 'away' | 'warn' | 'look'

const EYE_TEXT: Record<Eye, string> = {
  away: '뒤돌아 있음',
  warn: '곧 돌아봄',
  look: '돌아봄. 멈추기',
}

/** 술래 얼굴: 뒤돌아 있으면 감은 눈, 돌아보면 뜬 눈 */
function Tagger({ eye }: { eye: Eye }) {
  const open = eye === 'look'
  return (
    <svg className="mugunghwa-face" viewBox="0 0 80 80" aria-hidden="true">
      <circle className="mugunghwa-head" cx="40" cy="40" r="34" />
      {open ? (
        <>
          <circle className="mugunghwa-eye" cx="27" cy="36" r="7" />
          <circle className="mugunghwa-eye" cx="53" cy="36" r="7" />
          <circle className="mugunghwa-pupil" cx="27" cy="37" r="3" />
          <circle className="mugunghwa-pupil" cx="53" cy="37" r="3" />
        </>
      ) : (
        <>
          <path className="mugunghwa-lid" d="M20 37 q7 6 14 0" />
          <path className="mugunghwa-lid" d="M46 37 q7 6 14 0" />
        </>
      )}
      <path className="mugunghwa-lid" d={open ? 'M32 56 h16' : 'M32 54 q8 6 16 0'} />
    </svg>
  )
}

export function MugunghwaGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  const [phase, setPhase] = useState<Phase>('ready')
  const [eye, setEye] = useState<Eye>('away')
  const [pos, setPos] = useState<number[]>(() => order.map(() => 0))
  const [caught, setCaught] = useState<number | null>(null)
  const phaseRef = useRef<Phase>('ready')
  const eyeRef = useRef<Eye>('away')
  const posRef = useRef<number[]>(order.map(() => 0))
  const cycle = useRef<ReturnType<typeof setTimeout> | null>(null)
  const limit = useRef<ReturnType<typeof setTimeout> | null>(null)
  const { overlay, lose } = useLoseFinish(onFinish)
  const { guard } = useScreenGuard(now)

  const stop = () => {
    if (cycle.current !== null) clearTimeout(cycle.current)
    if (limit.current !== null) clearTimeout(limit.current)
    cycle.current = null
    limit.current = null
  }
  useEffect(() => stop, [])

  const setE = (e: Eye) => {
    eyeRef.current = e
    setEye(e)
  }
  const end = (loser: number, why: string) => {
    stop()
    phaseRef.current = 'done'
    setPhase('done')
    lose(order[loser], why)
  }

  // 뒤돌아 있기(마지막 0.3초는 예고) → 돌아보기 → 다시 뒤돌기
  const turnAway = () => {
    setE('away')
    setCaught(null)
    cycle.current = setTimeout(() => {
      setE('warn')
      cycle.current = setTimeout(() => {
        setE('look')
        playSfx('whoosh')
        cycle.current = setTimeout(turnAway, lookMs(rng))
      }, WARN_MS)
    }, awayMs(rng) - WARN_MS)
  }

  const start = () => {
    if (phaseRef.current !== 'ready') return
    phaseRef.current = 'play'
    setPhase('play')
    playSfx('goBeep')
    turnAway()
    limit.current = setTimeout(() => {
      const r = judgeTimeout(posRef.current, rng)
      end(r.loser, r.last.length > 1 ? '가장 뒤에 있음 (동점자 중 랜덤)' : '가장 뒤에 있음')
    }, LIMIT_MS)
  }

  const onTileDown = (i: number) => {
    if (phaseRef.current !== 'play' || posRef.current[i] >= GOAL) return
    const looking = eyeRef.current === 'look'
    const next = step(posRef.current[i], looking)
    posRef.current = posRef.current.map((p, k) => (k === i ? next : p))
    setPos(posRef.current)
    if (looking) {
      setCaught(i)
      playSfx('buzz')
      return
    }
    playSfx(next >= GOAL ? 'chime' : 'tapSoft')
    const left = remaining(posRef.current)
    if (left.length === 1) end(left[0], '마지막까지 남음')
  }

  return (
    <GameFrame
      rule={RULE}
      overlay={overlay}
      footer={
        phase === 'ready' ? (
          <button type="button" className="rg-btn" onClick={guard(start)}>
            시작
          </button>
        ) : null
      }
    >
      <div className={`mugunghwa-tagger mugunghwa-${eye}`} data-testid="mugunghwa-tagger" data-eye={eye}>
        <Tagger eye={eye} />
        <span className="mugunghwa-say" role="status">
          {phase === 'ready' ? '술래가 뒤돌았을 때만 누르기' : EYE_TEXT[eye]}
        </span>
      </div>
      <ul className="mugunghwa-lanes">
        {order.map((piece, i) => (
          <li key={piece.id} className="mugunghwa-lane">
            <span className="mugunghwa-who" aria-hidden="true">
              {piece.emoji}
            </span>
            <span className="mugunghwa-track">
              <span
                className="mugunghwa-fill"
                style={{ width: `${(pos[i] / GOAL) * 100}%`, background: piece.color }}
              />
            </span>
            <span className="mugunghwa-steps" data-testid={`mugunghwa-pos-${i}`}>
              {pos[i] >= GOAL ? '도착' : `${pos[i]}/${GOAL}`}
            </span>
          </li>
        ))}
      </ul>
      <PlayerTiles
        order={order}
        now={now}
        onTileDown={onTileDown}
        disabled={(i) => phase !== 'play' || pos[i] >= GOAL}
        renderStatus={(i) => (pos[i] >= GOAL ? '통과' : caught === i ? '들킴' : '')}
      />
    </GameFrame>
  )
}
