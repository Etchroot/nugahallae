import { useRef, useState } from 'react'
import type { GameProps } from '../types'
import { defaultRng } from '../../domain/rng'
import type { Rng } from '../../domain/rng'
import { playSfx } from '../../platform/sound'
import { GameFrame } from '../shared/GameFrame'
import { NextButton } from '../shared/NextButton'
import { RankList } from '../shared/RankList'
import { useScreenGuard } from '../shared/useScreenGuard'
import { useRecordFinish } from '../shared/useRecordFinish'
import {
  MAX_HUE,
  ROUNDS,
  hueColor,
  hueDistance,
  makeRecord,
  makeTargetSets,
  recordText,
  startHue,
  whyText,
} from './logic'
import type { HueRecord } from './logic'
import './hue.css'

const RULE = '같은 색 만들기. 가장 다르면 벌칙'

type Phase = 'ready' | 'aim' | 'done'

export function HueGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  // 사람마다 다른 목표 색
  const [sets] = useState(() => makeTargetSets(rng, order.length))
  const [idx, setIdx] = useState(0)
  const [phase, setPhase] = useState<Phase>('ready')
  const [round, setRound] = useState(0)
  const [hue, setHue] = useState(0)
  const [diffs, setDiffs] = useState<number[]>([])
  const [records, setRecords] = useState<HueRecord[]>([])
  const phaseRef = useRef<Phase>('ready')
  const { guard } = useScreenGuard(now)
  const targets = sets[Math.min(idx, order.length - 1)]

  const { ranked, overlay, finish } = useRecordFinish<HueRecord>({
    onFinish,
    rng,
    score: (r) => r.total,
    worse: 'higher',
    why: whyText,
  })

  const setP = (p: Phase) => {
    phaseRef.current = p
    setPhase(p)
  }

  const start = () => {
    if (phaseRef.current !== 'ready') return
    playSfx('tapSoft')
    setHue(startHue(targets[0], rng))
    setP('aim')
  }

  const confirm = () => {
    if (phaseRef.current !== 'aim') return
    const nextDiffs = [...diffs, hueDistance(hue, targets[round])]
    setDiffs(nextDiffs)
    playSfx('stopClick')
    if (nextDiffs.length >= ROUNDS) {
      setRecords((rs) => [...rs, makeRecord(order[idx], nextDiffs)])
      setP('done')
      return
    }
    setRound(round + 1)
    setHue(startHue(targets[round + 1], rng))
  }

  const next = () => {
    if (phaseRef.current !== 'done') return
    if (idx + 1 >= order.length) {
      finish(records)
      return
    }
    setIdx(idx + 1)
    setRound(0)
    setDiffs([])
    // 앞사람 손잡이 위치를 남기지 않는다
    setHue(0)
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
  const shown = phase !== 'ready'

  return (
    <GameFrame
      rule={RULE}
      turn={piece}
      footer={
        phase === 'ready' ? (
          <button key="start" type="button" className="rg-btn" onClick={guard(start)}>
            시작
          </button>
        ) : phase === 'aim' ? (
          <button key="confirm" type="button" className="rg-btn" onClick={guard(confirm)}>
            확정
          </button>
        ) : (
          <NextButton key="next" last={isLast} onNext={guard(next)} />
        )
      }
    >
      <div className="hue-pair">
        <div className="hue-box">
          <div
            className="hue-swatch"
            data-testid="hue-target"
            data-hue={shown ? targets[round] : undefined}
            style={shown ? { background: hueColor(targets[round]) } : undefined}
          />
          <div className="hue-label">목표 색</div>
        </div>
        <div className="hue-box">
          <div
            className="hue-swatch"
            data-testid="hue-mine"
            data-hue={shown ? hue : undefined}
            style={shown ? { background: hueColor(hue) } : undefined}
          />
          <div className="hue-label">내 색</div>
        </div>
      </div>
      <input
        className="hue-slider"
        type="range"
        min={0}
        max={MAX_HUE}
        step={1}
        value={hue}
        disabled={phase !== 'aim'}
        aria-label="색 막대"
        aria-valuetext="색 고르는 중"
        onChange={(e) => {
          if (phaseRef.current === 'aim') setHue(Number(e.target.value))
        }}
      />
      <div className="rg-note">
        {phase === 'ready'
          ? '시작을 누르면 목표 색 표시'
          : phase === 'aim'
            ? `${round + 1}번째 문제 · 막대를 밀어 색 맞추기`
            : recordText(makeRecord(piece, diffs))}
      </div>
    </GameFrame>
  )
}
