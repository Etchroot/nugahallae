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
import {
  BOARD_H,
  BOARD_W,
  LIMIT_MS,
  PROBLEM_COUNT,
  SLOT_COUNT,
  answerOf,
  makeProblems,
  pathPoints,
  pointAt,
  recordText,
  scoreOf,
  whyText,
} from './logic'
import type { BounceRecord, Pt } from './logic'
import './bounce.css'

const TICK_MS = 16
/** 공이 내려오는 시간 */
export const ANIM_MS = 1100
/** 맞았는지 보여 주는 시간 */
export const SHOWN_MS = 800
/** 새 문제가 나온 직후의 연타를 막는 시간 */
export const PICK_LOCK_MS = 250
const RULE = '공이 떨어질 칸 맞히기. 적게 맞히면 벌칙'
/** 한 칸의 그림 크기 */
const U = 50

type Phase = 'ready' | 'ask' | 'anim' | 'shown' | 'done'

export function BounceGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  // 사람마다 새 문제(단계별 난이도는 같음). 앞사람 정답을 외워도 소용없다
  const [problemSets] = useState(() => order.map(() => makeProblems(rng)))
  const [idx, setIdx] = useState(0)
  const [phase, setPhase] = useState<Phase>('ready')
  const [q, setQ] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [ball, setBall] = useState<Pt | null>(null)
  const [remain, setRemain] = useState(LIMIT_MS / 1000)
  const [correct, setCorrect] = useState(0)
  const [records, setRecords] = useState<BounceRecord[]>([])
  const [lastRec, setLastRec] = useState<BounceRecord | null>(null)
  const phaseRef = useRef<Phase>('ready')
  const qRef = useRef(0)
  const pickedRef = useRef<number | null>(null)
  const correctRef = useRef(0)
  const spent = useRef(0)
  const t0 = useRef(0)
  const interval = useRef<ReturnType<typeof setInterval> | null>(null)
  const { guard, prime } = useScreenGuard(now)

  const { ranked, overlay, finish } = useRecordFinish<BounceRecord>({
    onFinish,
    rng,
    score: (r) => scoreOf(r.correct, r.ms),
    worse: 'lower',
    why: whyText,
  })

  const stopTick = () => {
    if (interval.current !== null) clearInterval(interval.current)
    interval.current = null
  }
  useEffect(() => stopTick, [])

  const enter = (p: Phase) => {
    phaseRef.current = p
    t0.current = now()
    setPhase(p)
  }

  const ask = (n: number) => {
    qRef.current = n
    pickedRef.current = null
    setQ(n)
    setPicked(null)
    setBall(null)
    setRemain(LIMIT_MS / 1000)
    enter('ask')
  }

  const choose = (slot: number | null) => {
    if (phaseRef.current !== 'ask') return
    const el = now() - t0.current
    if (slot !== null && el < PICK_LOCK_MS) return
    spent.current += Math.min(LIMIT_MS, el)
    pickedRef.current = slot
    setPicked(slot)
    playSfx('whoosh')
    enter('anim')
  }

  const tick = () => {
    const el = now() - t0.current
    const p = phaseRef.current
    const problem = problemSets[idx][qRef.current]
    if (p === 'ask') {
      if (el >= LIMIT_MS) choose(null)
      else setRemain(Math.ceil((LIMIT_MS - el) / 1000))
    } else if (p === 'anim') {
      const f = Math.min(1, el / ANIM_MS)
      setBall(pointAt(pathPoints(problem), f))
      if (f < 1) return
      const ok = pickedRef.current === answerOf(problem)
      if (ok) {
        correctRef.current += 1
        setCorrect(correctRef.current)
      }
      playSfx(ok ? 'success' : 'buzz')
      enter('shown')
    } else if (p === 'shown') {
      if (el < SHOWN_MS) return
      if (qRef.current + 1 < PROBLEM_COUNT) {
        ask(qRef.current + 1)
        return
      }
      stopTick()
      prime()
      const rec: BounceRecord = { piece: order[idx], correct: correctRef.current, ms: Math.round(spent.current) }
      setRecords((rs) => [...rs, rec])
      setLastRec(rec)
      enter('done')
    }
  }

  const start = () => {
    if (phaseRef.current !== 'ready') return
    correctRef.current = 0
    spent.current = 0
    setCorrect(0)
    setLastRec(null)
    ask(0)
    interval.current = setInterval(tick, TICK_MS)
  }

  const next = () => {
    if (phaseRef.current !== 'done') return
    if (idx + 1 >= order.length) {
      finish(records)
      return
    }
    setIdx(idx + 1)
    setLastRec(null)
    setQ(0)
    setPicked(null)
    setBall(null)
    setCorrect(0)
    enter('ready')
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
  const problem = problemSets[Math.min(idx, order.length - 1)][q]
  const answer = answerOf(problem)
  const revealed = phase === 'shown' || phase === 'done'
  const hidden = phase === 'ready'

  // 방향 화살표: 출발점에서 나가는 방향으로 1.3칸
  const norm = Math.hypot(problem.slope, 1)
  const dx = problem.slope / norm
  const dy = 1 / norm
  const sx = problem.x0 * U
  const tipX = sx + dx * U * 1.3
  const tipY = dy * U * 1.3
  const head = [
    `${tipX + dx * 10},${tipY + dy * 10}`,
    `${tipX - dy * 9},${tipY + dx * 9}`,
    `${tipX + dy * 9},${tipY - dx * 9}`,
  ].join(' ')

  let note = '시작 시 첫 문제 표시'
  if (phase === 'ask') note = `${q + 1} / ${PROBLEM_COUNT} 문제 · ${remain}초`
  else if (phase === 'anim') note = `${q + 1} / ${PROBLEM_COUNT} 문제`
  else if (phase === 'shown')
    note = picked === answer ? '정답' : picked === null ? '시간 초과' : `오답, 정답은 ${answer + 1}번 칸`
  else if (phase === 'done' && lastRec) note = recordText(lastRec)

  let footer = null
  if (phase === 'ready') {
    footer = (
      <button key="start" type="button" className="rg-btn" onClick={guard(start)}>
        시작
      </button>
    )
  } else if (phase === 'done') {
    footer = <NextButton key="next" last={isLast} onNext={guard(next)} />
  }

  return (
    <GameFrame rule={RULE} turn={piece} footer={footer}>
      <div className="bounce-wrap">
        <svg
          className="bounce-board"
          viewBox={`-4 -14 ${BOARD_W * U + 8} ${BOARD_H * U + 18}`}
          role="img"
          aria-label="공이 튕기는 판"
        >
          <rect className="bounce-frame" x="0" y="0" width={BOARD_W * U} height={BOARD_H * U} />
          {Array.from({ length: SLOT_COUNT - 1 }, (_, i) => (
            <line
              key={i}
              className="bounce-divider"
              x1={(i + 1) * U}
              x2={(i + 1) * U}
              y1={BOARD_H * U - 28}
              y2={BOARD_H * U}
            />
          ))}
          {hidden ? null : (
            <>
              {revealed ? (
                <polyline
                  className="bounce-path"
                  data-testid="bounce-path"
                  points={pathPoints(problem)
                    .map((p) => `${p.x * U},${p.y * U}`)
                    .join(' ')}
                />
              ) : null}
              <line className="bounce-arrow" x1={sx} y1={0} x2={tipX} y2={tipY} />
              <polygon className="bounce-arrow-head" points={head} />
              <circle className="bounce-start" cx={sx} cy={0} r={7} />
              {ball ? <circle className="bounce-ball" data-testid="bounce-ball" cx={ball.x * U} cy={ball.y * U} r={9} /> : null}
            </>
          )}
        </svg>
        <div className="bounce-slots">
          {Array.from({ length: SLOT_COUNT }, (_, i) => {
            let cls = 'bounce-slot'
            if (revealed && i === answer) cls += ' bounce-right'
            else if (revealed && i === picked) cls += ' bounce-miss'
            else if (phase === 'anim' && i === picked) cls += ' bounce-picked'
            return (
              <button
                key={i}
                type="button"
                className={cls}
                aria-label={`${i + 1}번 칸`}
                disabled={phase !== 'ask'}
                onClick={() => choose(i)}
              >
                {i + 1}
              </button>
            )
          })}
        </div>
      </div>
      <div className="rg-note" data-testid="bounce-note">
        {note}
        {phase !== 'ready' && phase !== 'done' ? ` · 정답 ${correct}` : ''}
      </div>
    </GameFrame>
  )
}
