import { useEffect, useRef, useState } from 'react'
import type { GameProps } from '../types'
import { pieceLabel } from '../../domain/pieces'
import { defaultRng } from '../../domain/rng'
import type { Rng } from '../../domain/rng'
import { playSfx } from '../../platform/sound'
import { GameFrame } from '../shared/GameFrame'
import { useLoseFinish } from '../shared/useLoseFinish'
import { finishedCount, makeRace, positionAt } from './logic'
import type { Race } from './logic'
import './race.css'

const TICK_MS = 16
const RULE = '끝까지 지켜보기. 꼴찌면 벌칙'

export function RaceGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  const [race] = useState<Race>(() => makeRace(order.length, rng))
  const [elapsed, setElapsed] = useState<number | null>(null)
  const started = useRef(false)
  const t0 = useRef(0)
  const arrived = useRef(0)
  const interval = useRef<ReturnType<typeof setInterval> | null>(null)
  const { overlay, lose } = useLoseFinish(onFinish)

  const stopTick = () => {
    if (interval.current !== null) clearInterval(interval.current)
    interval.current = null
  }
  useEffect(() => stopTick, [])

  const start = () => {
    if (started.current) return
    started.current = true
    playSfx('goBeep')
    t0.current = now()
    setElapsed(0)
    interval.current = setInterval(() => {
      const e = Math.min(race.endMs, now() - t0.current)
      setElapsed(e)
      const count = finishedCount(race, e)
      if (count > arrived.current && count < order.length) playSfx('pop')
      arrived.current = count
      if (e >= race.endMs) {
        stopTick()
        lose(order[race.loser], '꼴찌 도착')
      }
    }, TICK_MS)
  }

  const running = elapsed !== null
  const over = running && elapsed >= race.endMs

  return (
    <GameFrame
      rule={RULE}
      guide={over ? '모두 도착' : running ? '끝까지 지켜보기' : '출발 누르면 함께 달리기'}
      overlay={overlay}
      footer={
        running ? null : (
          <button type="button" className="rg-btn" onClick={start}>
            출발
          </button>
        )
      }
    >
      <ol className="race-lanes">
        {order.map((p, i) => {
          const pos = positionAt(race.runners[i], elapsed ?? 0)
          const rank = pos >= 1 ? race.ranks[i] : null
          const lost = rank === order.length
          return (
            <li key={p.id} className="race-lane" aria-label={pieceLabel(p) + (rank ? ` ${rank}등` : '')}>
              <div className="race-track">
                <span
                  className="race-runner"
                  data-testid="race-runner"
                  data-pos={pos.toFixed(3)}
                  style={{ left: `calc((100% - 32px) * ${pos})`, background: p.color }}
                  aria-hidden="true"
                >
                  {p.emoji}
                </span>
              </div>
              <span className={'race-rank' + (lost ? ' race-last' : '')} data-testid="race-rank" aria-hidden="true">
                {rank ? (lost ? '꼴찌' : `${rank}등`) : ''}
              </span>
            </li>
          )
        })}
      </ol>
    </GameFrame>
  )
}
