import { useEffect, useRef, useState } from 'react'
import type { GameProps } from '../types'
import type { Piece } from '../../domain/pieces'
import { defaultRng } from '../../domain/rng'
import type { Rng } from '../../domain/rng'
import { notePitch, playSfx } from '../../platform/sound'
import { GameFrame } from '../shared/GameFrame'
import { NextButton } from '../shared/NextButton'
import { RankList } from '../shared/RankList'
import { useScreenGuard } from '../shared/useScreenGuard'
import { useRecordFinish } from '../shared/useRecordFinish'
import { HITS, LIMIT_MS, makeRecord, makeStays, makeSteps, recordText, scoreOf, stepIndexAt, whyText } from './logic'
import type { RunawayRecord } from './logic'
import './runaway.css'

const TICK_MS = 16
const RULE = '달아나기 전에 다섯 번 누르기. 가장 느리면 벌칙'

type Phase = 'ready' | 'play' | 'done'

export function RunawayGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  // 머무는 시간은 모두 같고, 자리는 사람마다 새로 뽑는다(앞사람 판을 보고 미리 댈 수 없게)
  const [sets] = useState(() => {
    const stays = makeStays(rng)
    return order.map(() => makeSteps(rng, stays))
  })
  const [idx, setIdx] = useState(0)
  const steps = sets[Math.min(idx, sets.length - 1)]
  const [phase, setPhase] = useState<Phase>('ready')
  const [step, setStep] = useState(0)
  const [hits, setHits] = useState(0)
  /** 이미 누른 자리 번호: 버튼이 다음 자리로 갈 때까지 다시 누를 수 없다 */
  const [hitStep, setHitStep] = useState(-1)
  const [records, setRecords] = useState<RunawayRecord[]>([])
  const [lastRec, setLastRec] = useState<RunawayRecord | null>(null)
  const phaseRef = useRef<Phase>('ready')
  const hitsRef = useRef(0)
  const hitStepRef = useRef(-1)
  const t0 = useRef(0)
  const interval = useRef<ReturnType<typeof setInterval> | null>(null)
  const { guard, prime } = useScreenGuard(now)

  const { ranked, overlay, finish } = useRecordFinish<RunawayRecord>({
    onFinish,
    rng,
    score: scoreOf,
    worse: 'higher',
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

  const end = (ms: number) => {
    if (phaseRef.current !== 'play') return
    stopTick()
    const rec = makeRecord(order[idx], ms, hitsRef.current)
    playSfx(hitsRef.current < HITS ? 'buzz' : 'record')
    prime()
    setRecords((rs) => [...rs, rec])
    setLastRec(rec)
    setP('done')
  }

  const start = () => {
    if (phaseRef.current !== 'ready') return
    hitsRef.current = 0
    hitStepRef.current = -1
    setHits(0)
    setHitStep(-1)
    setStep(0)
    setLastRec(null)
    playSfx('goBeep')
    t0.current = now()
    setP('play')
    interval.current = setInterval(() => {
      const ms = now() - t0.current
      if (ms >= LIMIT_MS) end(LIMIT_MS)
      else setStep(stepIndexAt(steps, ms))
    }, TICK_MS)
  }

  const press = () => {
    if (phaseRef.current !== 'play') return
    const ms = now() - t0.current
    if (ms >= LIMIT_MS) {
      end(LIMIT_MS)
      return
    }
    // 화면이 아니라 누른 순간의 시간으로 자리를 다시 계산한다
    const at = stepIndexAt(steps, ms)
    if (at !== step || hitStepRef.current === at) return
    hitStepRef.current = at
    hitsRef.current += 1
    setHitStep(at)
    setHits(hitsRef.current)
    if (hitsRef.current >= HITS) {
      end(ms)
      return
    }
    playSfx('note', { pitch: notePitch(hitsRef.current - 1) })
  }

  const next = () => {
    if (phaseRef.current !== 'done') return
    if (idx + 1 >= order.length) {
      finish(records)
      return
    }
    setIdx(idx + 1)
    setHits(0)
    setHitStep(-1)
    setStep(0)
    setLastRec(null)
    setP('ready')
  }

  if (ranked) {
    return (
      <GameFrame rule={RULE} overlay={overlay}>
        <RankList rows={ranked.map((r) => ({ piece: r.piece, text: recordText(r) }))} />
      </GameFrame>
    )
  }

  const piece: Piece = order[Math.min(idx, order.length - 1)]
  const isLast = idx + 1 >= order.length
  const spot = steps[Math.min(step, steps.length - 1)]
  const pos = { left: `${spot.x * 100}%`, top: `${spot.y * 100}%` }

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
      {phase === 'play' ? (
        <div className="runaway-dots" role="img" aria-label={`${hits}번 누름`} data-testid="runaway-hits" data-hits={hits}>
          {Array.from({ length: HITS }, (_, i) => (
            <span key={i} className={'runaway-dot' + (i < hits ? ' runaway-on' : '')} />
          ))}
        </div>
      ) : (
        <div className="rg-note" data-testid="runaway-status">
          {phase === 'done' && lastRec ? recordText(lastRec) : '달아나기 전에 누르기'}
        </div>
      )}
      <div className="runaway-field" onContextMenu={(e) => e.preventDefault()}>
        <div className="runaway-area">
          {phase === 'play' &&
            (hitStep === step ? (
              <span className="runaway-ghost" style={pos} />
            ) : (
              <button
                type="button"
                className="runaway-btn"
                data-testid="runaway-btn"
                aria-label="버튼"
                style={{ ...pos, background: piece.color }}
                onPointerDown={press}
                onKeyDown={(e) => {
                  if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
                    e.preventDefault()
                    press()
                  }
                }}
              />
            ))}
        </div>
      </div>
    </GameFrame>
  )
}
