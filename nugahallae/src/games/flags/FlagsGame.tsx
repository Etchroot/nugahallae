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
import {
  ANSWERS, INPUT_LOCK_MS, LIMIT_MS, QUESTION_COUNT, START_STATE, makeQuestions, makeRecord, recordText, remix,
  scoreOf, whyText,
} from './logic'
import type { Answer, FlagState, FlagsRecord } from './logic'
import './flags.css'

const TICK_MS = 100
/** '+1초' 표시가 남는 시간 */
const PENALTY_FLASH_MS = 600
const RULE = '말 그대로 깃발 움직이기. 가장 느리면 벌칙'

type Phase = 'ready' | 'play' | 'done'

export function FlagsGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  // 종류 구성은 판마다 한 번 정하고, 문제 순서와 깃발은 사람마다 새로 뽑는다
  const [base] = useState(() => makeQuestions(rng))
  const [questions, setQuestions] = useState(() => remix(base, rng))
  const questionsRef = useRef(questions)
  const [idx, setIdx] = useState(0)
  const [phase, setPhase] = useState<Phase>('ready')
  const [qi, setQi] = useState(0)
  const [flags, setFlags] = useState<FlagState>(START_STATE)
  const [penalty, setPenalty] = useState(false)
  const [records, setRecords] = useState<FlagsRecord[]>([])
  const [lastRec, setLastRec] = useState<FlagsRecord | null>(null)
  const phaseRef = useRef<Phase>('ready')
  const qiRef = useRef(0)
  const mistakes = useRef(0)
  const t0 = useRef(0)
  const shownAt = useRef(0)
  const interval = useRef<ReturnType<typeof setInterval> | null>(null)
  const penaltyTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const { guard, prime } = useScreenGuard(now)

  const { ranked, overlay, finish } = useRecordFinish<FlagsRecord>({
    onFinish,
    rng,
    score: scoreOf,
    worse: 'higher',
    why: whyText,
  })

  const stopTimers = () => {
    if (interval.current !== null) clearInterval(interval.current)
    interval.current = null
    if (penaltyTimer.current !== null) clearTimeout(penaltyTimer.current)
    penaltyTimer.current = null
  }
  useEffect(() => stopTimers, [])

  const setP = (p: Phase) => {
    phaseRef.current = p
    setPhase(p)
  }

  const end = (elapsed: number) => {
    if (phaseRef.current !== 'play') return
    stopTimers()
    const left = QUESTION_COUNT - qiRef.current
    const rec = makeRecord(order[idx], elapsed, mistakes.current, left)
    playSfx(left > 0 ? 'buzz' : 'record')
    prime()
    setPenalty(false)
    setRecords((rs) => [...rs, rec])
    setLastRec(rec)
    setP('done')
  }

  const start = () => {
    if (phaseRef.current !== 'ready') return
    qiRef.current = 0
    mistakes.current = 0
    setQi(0)
    setFlags(START_STATE)
    setPenalty(false)
    setLastRec(null)
    playSfx('goBeep')
    t0.current = now()
    shownAt.current = t0.current
    setP('play')
    // 화면에 시간을 보여 주지는 않고, 30초 상한만 지킨다
    interval.current = setInterval(() => {
      if (now() - t0.current >= LIMIT_MS) end(LIMIT_MS)
    }, TICK_MS)
  }

  const answer = (a: Answer) => {
    if (phaseRef.current !== 'play') return
    const t = now()
    if (t - shownAt.current < INPUT_LOCK_MS) return
    if (t - t0.current >= LIMIT_MS) {
      end(LIMIT_MS)
      return
    }
    const q = questionsRef.current[qiRef.current]
    if (a !== q.answer) {
      mistakes.current += 1
      playSfx('buzz', { gain: 0.6 })
      setPenalty(true)
      if (penaltyTimer.current !== null) clearTimeout(penaltyTimer.current)
      penaltyTimer.current = setTimeout(() => setPenalty(false), PENALTY_FLASH_MS)
      return
    }
    setFlags(q.after)
    qiRef.current += 1
    if (qiRef.current >= QUESTION_COUNT) {
      end(t - t0.current)
      return
    }
    playSfx('note', { pitch: notePitch(qiRef.current - 1) })
    shownAt.current = t
    setQi(qiRef.current)
  }

  const next = () => {
    if (phaseRef.current !== 'done') return
    if (idx + 1 >= order.length) {
      finish(records)
      return
    }
    setIdx(idx + 1)
    questionsRef.current = remix(base, rng)
    setQuestions(questionsRef.current)
    setQi(0)
    setFlags(START_STATE)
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
  const q = questions[Math.min(qi, questions.length - 1)]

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
      <div className="flags-pair" data-testid="flags-pair" data-blue={flags.blue ? 'up' : 'down'} data-white={flags.white ? 'up' : 'down'}>
        <div className="flags-one">
          <div className="flags-pole">
            <span className={'flags-cloth flags-blue' + (flags.blue ? ' flags-up' : '')} />
          </div>
          청기
        </div>
        <div className="flags-one">
          <div className="flags-pole">
            <span className={'flags-cloth flags-white' + (flags.white ? ' flags-up' : '')} />
          </div>
          백기
        </div>
      </div>
      {phase === 'play' ? (
        <>
          <div className="flags-meta">
            <span data-testid="flags-progress">
              {qi + 1} / {QUESTION_COUNT}
            </span>
            <span className="flags-penalty" data-testid="flags-penalty" role="status">
              {penalty ? '+1초' : ''}
            </span>
          </div>
          <div className="rg-card flags-card" data-testid="flags-command">
            {q.text}
          </div>
          <div className="rg-choices">
            {ANSWERS.map((a) => (
              <button
                key={a.id}
                type="button"
                className={'rg-choice flags-choice' + (a.id === 'stay' ? ' flags-stay' : '')}
                data-answer={a.id}
                onPointerDown={() => answer(a.id)}
                onKeyDown={(e) => {
                  if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
                    e.preventDefault()
                    answer(a.id)
                  }
                }}
                onContextMenu={(e) => e.preventDefault()}
              >
                {a.label}
              </button>
            ))}
          </div>
        </>
      ) : (
        <div className="rg-note" data-testid="flags-status">
          {phase === 'done' && lastRec ? recordText(lastRec) : '하지 말라는 말에 속지 않기'}
        </div>
      )}
    </GameFrame>
  )
}
