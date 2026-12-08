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
import { DURATION_MS, HOLES, hitIndex, makeSchedule, recordText, visibleAt, whyText } from './logic'
import type { WhackRecord } from './logic'
import './whack.css'

const TICK_MS = 16
const HIT_FLASH_MS = 160
const RULE = '두더지를 가장 적게 잡으면 벌칙'

type Phase = 'ready' | 'running' | 'done'

export function WhackGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  // 등장 일정은 한 번만 만들어 모두에게 똑같이 쓴다
  const [schedule] = useState(() => makeSchedule(rng))
  const [idx, setIdx] = useState(0)
  const [phase, setPhase] = useState<Phase>('ready')
  const [elapsed, setElapsed] = useState(0)
  const [count, setCount] = useState(0)
  const [records, setRecords] = useState<WhackRecord[]>([])
  const [flash, setFlash] = useState<{ hole: number; until: number } | null>(null)
  const phaseRef = useRef<Phase>('ready')
  const caught = useRef(new Set<number>())
  const t0 = useRef(0)
  const interval = useRef<ReturnType<typeof setInterval> | null>(null)
  const { guard, prime } = useScreenGuard(now)

  const { ranked, overlay, finish } = useRecordFinish<WhackRecord>({
    onFinish,
    rng,
    score: (r) => r.n,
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

  const end = () => {
    stopTick()
    playSfx('record')
    prime()
    const rec: WhackRecord = { piece: order[idx], n: caught.current.size }
    setRecords((rs) => [...rs, rec])
    setElapsed(DURATION_MS)
    setP('done')
  }
  const endRef = useRef(end)
  endRef.current = end

  const start = () => {
    if (phaseRef.current !== 'ready') return
    caught.current = new Set()
    setCount(0)
    setElapsed(0)
    setFlash(null)
    playSfx('goBeep')
    t0.current = now()
    setP('running')
    interval.current = setInterval(() => {
      const e = now() - t0.current
      if (e >= DURATION_MS) endRef.current()
      else setElapsed(e)
    }, TICK_MS)
  }

  const tapHole = (hole: number) => {
    if (phaseRef.current !== 'running') return
    const e = now() - t0.current
    if (e >= DURATION_MS) return
    const i = hitIndex(schedule, e, hole, caught.current)
    if (i < 0) return
    caught.current.add(i)
    setCount(caught.current.size)
    setElapsed(e)
    setFlash({ hole, until: e + HIT_FLASH_MS })
    playSfx('pop')
  }

  const next = () => {
    if (phaseRef.current !== 'done') return
    if (idx + 1 >= order.length) {
      finish(records)
      return
    }
    setIdx(idx + 1)
    setCount(0)
    setElapsed(0)
    setP('ready')
  }

  const piece: Piece = order[Math.min(idx, order.length - 1)]
  const isLast = idx + 1 >= order.length

  if (ranked) {
    return (
      <div className="rg-root">
        <div className="rg-bar">{RULE}</div>
        <RankList rows={ranked.map((r) => ({ piece: r.piece, text: recordText(r) }))} />
        {overlay && (
          <div className="rg-overlay" role="status">
            {overlay}
          </div>
        )}
      </div>
    )
  }

  const up = new Set(
    phase === 'running' ? visibleAt(schedule, elapsed, caught.current).map((i) => schedule[i].hole) : [],
  )
  const left = Math.max(0, Math.ceil((DURATION_MS - elapsed) / 1000))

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
      <div className="whack-info">
        <span>{phase === 'done' ? '끝' : `남은 시간 ${left}초`}</span>
        <span>
          <b data-testid="whack-count">{count}</b>마리
        </span>
      </div>
      <div className="whack-board">
        {Array.from({ length: HOLES }, (_, hole) => {
          const hit = phase === 'running' && flash !== null && flash.hole === hole && elapsed < flash.until
          return (
            <button
              key={hole}
              type="button"
              className={'whack-hole' + (hit ? ' whack-hit' : '')}
              aria-label={`구멍 ${hole + 1}${up.has(hole) ? ' 두더지' : ''}`}
              data-testid={`whack-hole-${hole}`}
              onPointerDown={() => tapHole(hole)}
              onContextMenu={(e) => e.preventDefault()}
            >
              {up.has(hole) ? (
                <span className="whack-mole" data-testid="whack-mole">
                  <span className="whack-eye whack-eye-l" />
                  <span className="whack-eye whack-eye-r" />
                  <span className="whack-nose" />
                </span>
              ) : null}
            </button>
          )
        })}
      </div>
    </GameFrame>
  )
}
