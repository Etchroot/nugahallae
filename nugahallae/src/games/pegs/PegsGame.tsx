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
import { BINS, DROPS, ROWS, STEP_MS, binOf, dropPath, makeScores, pinsOfRow, recordText, whyText } from './logic'
import type { PegsRecord } from './logic'
import './pegs.css'

const TICK_MS = 16
const RULE = '두 번 떨어뜨려 합이 낮으면 벌칙'
/** 마지막 단계: 공이 칸 안에 들어간 상태 */
const LAST_STEP = ROWS + 1

// 그림 좌표(viewBox 280 x 250). 반 칸 = 20
const W = 280
const H = 250
const px = (x: number) => 20 + x * 20
const pinY = (r: number) => 24 + r * 28
const BIN_TOP = 196
const ballY = (step: number) => (step === 0 ? 8 : step >= LAST_STEP ? BIN_TOP + 34 : pinY(step - 1) + 14)

export function PegsGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  const [scores] = useState(() => makeScores(rng))
  const [idx, setIdx] = useState(0)
  const [got, setGot] = useState<number[]>([])
  const [fall, setFall] = useState<{ id: number; path: number[]; step: number } | null>(null)
  const [records, setRecords] = useState<PegsRecord[]>([])
  const busy = useRef(false)
  const dropped = useRef(0)
  const t0 = useRef(0)
  const interval = useRef<ReturnType<typeof setInterval> | null>(null)
  const { guard, prime } = useScreenGuard(now)

  const { ranked, overlay, finish } = useRecordFinish<PegsRecord>({
    onFinish,
    rng,
    score: (r) => r.total,
    worse: 'lower',
    why: whyText,
  })

  const stopTick = () => {
    if (interval.current !== null) clearInterval(interval.current)
    interval.current = null
  }
  useEffect(() => stopTick, [])

  const drop = (start: number) => {
    if (busy.current || dropped.current >= DROPS) return
    busy.current = true
    dropped.current += 1
    // 경로는 누르는 순간 정해지고, 화면은 시간에 맞춰 한 줄씩 따라간다
    const path = dropPath(start, rng)
    const id = dropped.current
    let shown = 0
    t0.current = now()
    playSfx('tapSoft')
    setFall({ id, path, step: 0 })
    interval.current = setInterval(() => {
      const step = Math.min(LAST_STEP, Math.floor((now() - t0.current) / STEP_MS))
      if (step === shown) return
      shown = step
      setFall({ id, path, step })
      if (step < LAST_STEP) {
        playSfx('tick')
        return
      }
      stopTick()
      busy.current = false
      playSfx(dropped.current >= DROPS ? 'record' : 'pop')
      prime()
      setGot((g) => [...g, scores[binOf(path)]])
    }, TICK_MS)
  }

  const done = got.length >= DROPS
  const isLast = idx + 1 >= order.length
  const total = got.reduce((a, b) => a + b, 0)

  const next = () => {
    if (!done) return
    const all = [...records, { piece: order[idx], total }]
    if (isLast) {
      finish(all)
      return
    }
    dropped.current = 0
    setRecords(all)
    setIdx(idx + 1)
    setGot([])
    setFall(null)
  }

  if (ranked) {
    return (
      <GameFrame rule={RULE} overlay={overlay}>
        <RankList rows={ranked.map((r) => ({ piece: r.piece, text: recordText(r) }))} />
      </GameFrame>
    )
  }

  const piece = order[idx]
  const falling = fall !== null && fall.step < LAST_STEP
  const landed = fall !== null && fall.step >= LAST_STEP ? binOf(fall.path) : null
  let note = `떨어뜨릴 자리 선택 (${Math.min(got.length + 1, DROPS)}/${DROPS})`
  if (falling) note = ' '
  else if (done) note = `${got.join('점 + ')}점 = 합 ${total}점`
  else if (got.length > 0) note = `${got[got.length - 1]}점. 한 번 더 선택 (${got.length + 1}/${DROPS})`

  return (
    <GameFrame
      rule={RULE}
      turn={piece}
      footer={done ? <NextButton key="next" last={isLast} onNext={guard(next)} /> : null}
    >
      <div className="pegs-board">
        <div className="pegs-starts">
          {Array.from({ length: BINS }, (_, i) => (
            <button
              key={i}
              type="button"
              className="pegs-start"
              aria-label={`${i + 1}번 자리`}
              disabled={falling || done}
              onClick={() => drop(i)}
            >
              <svg aria-hidden="true" width="16" height="12" viewBox="0 0 16 12">
                <path d="M1 1h14L8 11z" fill="currentColor" />
              </svg>
            </button>
          ))}
        </div>
        <svg className="pegs-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`칸 점수 ${scores.join(', ')}`}>
          {Array.from({ length: ROWS }, (_, r) =>
            pinsOfRow(r).map((x) => <circle key={`${r}-${x}`} className="pegs-pin" cx={px(x)} cy={pinY(r)} r="4" />),
          )}
          {scores.map((s, b) => (
            <g key={b}>
              <rect
                className={'pegs-bin' + (landed === b ? ' pegs-bin-hit' : '')}
                x={b * 40 + 2}
                y={BIN_TOP}
                width="36"
                height={H - BIN_TOP - 2}
                rx="6"
              />
              <text className="pegs-score" x={b * 40 + 20} y={BIN_TOP + 22} textAnchor="middle" data-testid="pegs-score">
                {s}
              </text>
            </g>
          ))}
          {fall ? (
            <circle
              key={fall.id}
              className="pegs-ball"
              data-testid="pegs-ball"
              data-step={fall.step}
              data-x={fall.path[Math.min(fall.step, ROWS)]}
              r="9"
              fill={piece.color}
              style={{ transform: `translate(${px(fall.path[Math.min(fall.step, ROWS)])}px, ${ballY(fall.step)}px)` }}
            />
          ) : null}
        </svg>
      </div>
      <div className="rg-note" role="status">
        {note}
      </div>
    </GameFrame>
  )
}
