import { useEffect, useRef, useState } from 'react'
import type { GameProps } from '../types'
import { pieceLabel } from '../../domain/pieces'
import { defaultRng } from '../../domain/rng'
import type { Rng } from '../../domain/rng'
import { playSfx } from '../../platform/sound'
import { GameFrame } from '../shared/GameFrame'
import { useLoseFinish } from '../shared/useLoseFinish'
import { useScreenGuard } from '../shared/useScreenGuard'
import { TIE_SUFFIX } from '../shared/useRecordFinish'
import {
  MAX_LAPS,
  MAX_MARKS,
  TOPICS,
  applyVerdict,
  isOut,
  lapOf,
  limitFor,
  pickByMarks,
  shuffle,
  topicText,
} from './logic'
import './fivesec.css'

const TICK_MS = 50
const RULE = '시간 안에 세 가지 말하기. 실패 2번이면 벌칙'

type Phase = 'ready' | 'run' | 'judge'

export function FiveSecGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  const n = order.length
  const [deck] = useState(() => shuffle(TOPICS, rng))
  const [phase, setPhase] = useState<Phase>('ready')
  const [turns, setTurns] = useState(0)
  const [marks, setMarks] = useState<number[]>(() => order.map(() => 0))
  const [left, setLeft] = useState(1)
  const phaseRef = useRef<Phase>('ready')
  const turnsRef = useRef(0)
  const marksRef = useRef(marks)
  const t0 = useRef(0)
  const interval = useRef<ReturnType<typeof setInterval> | null>(null)
  const { overlay, lose, done, isDone } = useLoseFinish(onFinish)
  const { guard, prime } = useScreenGuard(now)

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

  const tick = () => {
    if (phaseRef.current !== 'run') return
    const limit = limitFor(lapOf(turnsRef.current, n))
    const elapsed = now() - t0.current
    if (elapsed >= limit) {
      stop()
      setLeft(0)
      prime()
      playSfx('stopClick')
      setP('judge')
      return
    }
    setLeft(1 - elapsed / limit)
  }
  const tickRef = useRef(tick)
  tickRef.current = tick

  const begin = () => {
    if (phaseRef.current !== 'ready' || isDone()) return
    t0.current = now()
    setLeft(1)
    playSfx('goBeep')
    setP('run')
    interval.current = setInterval(() => tickRef.current(), TICK_MS)
  }

  const verdict = (success: boolean) => {
    if (phaseRef.current !== 'judge' || isDone()) return
    const idx = turnsRef.current % n
    marksRef.current = applyVerdict(marksRef.current, idx, success)
    setMarks(marksRef.current)
    if (isOut(marksRef.current, idx)) {
      lose(order[idx], `실패 ${MAX_MARKS}번`)
      return
    }
    // 정해진 바퀴를 다 돌면 실패가 가장 많은 사람으로 끝낸다
    if (turnsRef.current + 1 >= MAX_LAPS * n) {
      const pick = pickByMarks(marksRef.current, rng)
      const top = marksRef.current[pick.idx]
      lose(order[pick.idx], `${top > 0 ? `실패 ${top}번으로 가장 많음` : `${MAX_LAPS}바퀴 모두 성공`}${pick.tie ? TIE_SUFFIX : ''}`)
      return
    }
    playSfx(success ? 'success' : 'buzz')
    turnsRef.current += 1
    setTurns(turnsRef.current)
    setLeft(1)
    setP('ready')
  }

  const idx = turns % n
  const limitSec = limitFor(lapOf(turns, n)) / 1000

  return (
    <GameFrame
      rule={RULE}
      turn={order[idx]}
      overlay={overlay}
      footer={
        phase === 'ready' ? (
          <button type="button" className="rg-btn" onClick={guard(begin)}>
            시작
          </button>
        ) : phase === 'judge' ? (
          <div className="fivesec-judge">
            <div className="rg-choices">
              <button type="button" className="rg-choice" disabled={done} onClick={guard(() => verdict(true))}>
                성공
              </button>
              <button type="button" className="rg-choice" disabled={done} onClick={guard(() => verdict(false))}>
                실패
              </button>
            </div>
          </div>
        ) : null
      }
    >
      <div className="fivesec-chips">
        {order.map((p, i) => (
          <span
            key={p.id}
            className={'fivesec-chip' + (i === idx ? ' fivesec-now' : '')}
            role="img"
            aria-label={`${pieceLabel(p)} 실패 ${marks[i]}번`}
          >
            <span className="fivesec-face" style={{ background: p.color }}>
              {p.emoji}
            </span>
            {Array.from({ length: MAX_MARKS }, (_, k) => (
              <span key={k} className={'fivesec-mark' + (k < marks[i] ? ' fivesec-on' : '')} />
            ))}
          </span>
        ))}
      </div>
      {/* 주제는 시작을 눌러야 보인다. 미리 읽고 답을 준비하지 못하게 한다 */}
      <div className={'rg-card' + (phase === 'ready' ? ' fivesec-hidden' : '')} data-testid="fivesec-topic">
        {phase === 'ready' ? '주제 가림' : topicText(deck[turns % deck.length])}
      </div>
      <div className="fivesec-bar" aria-hidden="true">
        <div
          className={'fivesec-fill' + (left < 0.3 ? ' fivesec-low' : '')}
          data-testid="fivesec-fill"
          style={{ width: `${Math.max(0, left) * 100}%` }}
        />
      </div>
      <p className="rg-note">
        {phase === 'ready' && `시작을 누르면 주제 공개 · ${limitSec}초`}
        {phase === 'run' && '세 가지를 소리 내어 말하기'}
        {phase === 'judge' && '다 말했는지 다른 사람들이 선택'}
      </p>
    </GameFrame>
  )
}
