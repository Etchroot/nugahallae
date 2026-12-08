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
import { MAX_MS, PENALTY_MS, makeQuestions, makeRecord, recordText, whyText } from './logic'
import type { ProverbRecord } from './logic'
import './proverb.css'

const RULE = '속담 뒷부분 고르기. 느리면 벌칙'
const TICK_MS = 100
/** 같은 자리의 버튼을 연달아 눌러 다음 문제까지 답해 버리는 것을 막는다 */
export const ANSWER_LOCK_MS = 150

type Phase = 'ready' | 'playing' | 'done'

export function ProverbGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  const [questions] = useState(() => makeQuestions(rng))
  const [idx, setIdx] = useState(0)
  const [phase, setPhase] = useState<Phase>('ready')
  const [q, setQ] = useState(0)
  const [shown, setShown] = useState(0)
  const [miss, setMiss] = useState(false)
  const [records, setRecords] = useState<ProverbRecord[]>([])
  const [lastRec, setLastRec] = useState<ProverbRecord | null>(null)
  const run = useRef({ phase: 'ready' as Phase, t0: 0, penalty: 0, q: 0, lastAt: Number.NEGATIVE_INFINITY })
  const interval = useRef<ReturnType<typeof setInterval> | null>(null)
  const { guard, prime } = useScreenGuard(now)

  const { ranked, overlay, finish } = useRecordFinish<ProverbRecord>({
    onFinish,
    rng,
    score: (r) => r.ms,
    worse: 'higher',
    why: whyText,
  })

  const stopTick = () => {
    if (interval.current !== null) clearInterval(interval.current)
    interval.current = null
  }
  useEffect(() => stopTick, [])

  const elapsed = () => now() - run.current.t0 + run.current.penalty

  const end = (ms: number) => {
    stopTick()
    run.current.phase = 'done'
    const rec = makeRecord(order[idx], ms)
    playSfx('record')
    prime()
    setRecords((rs) => [...rs, rec])
    setLastRec(rec)
    setPhase('done')
  }

  const start = () => {
    if (run.current.phase !== 'ready') return
    run.current = { phase: 'playing', t0: now(), penalty: 0, q: 0, lastAt: Number.NEGATIVE_INFINITY }
    playSfx('goBeep')
    setQ(0)
    setShown(0)
    setMiss(false)
    setPhase('playing')
    interval.current = setInterval(() => {
      const e = elapsed()
      if (e >= MAX_MS) end(MAX_MS)
      else setShown(e)
    }, TICK_MS)
  }

  const answer = (option: string) => {
    const r = run.current
    if (r.phase !== 'playing') return
    const t = now()
    if (t - r.lastAt < ANSWER_LOCK_MS) return
    r.lastAt = t
    const ok = questions[r.q].back === option
    if (!ok) r.penalty += PENALTY_MS
    playSfx(ok ? 'pop' : 'buzz')
    setMiss(!ok)
    const e = elapsed()
    if (e >= MAX_MS || r.q + 1 >= questions.length) {
      end(Math.min(e, MAX_MS))
      return
    }
    r.q += 1
    setQ(r.q)
    setShown(e)
  }

  const next = () => {
    if (run.current.phase !== 'done') return
    if (idx + 1 >= order.length) {
      finish(records)
      return
    }
    run.current.phase = 'ready'
    setIdx(idx + 1)
    setLastRec(null)
    setMiss(false)
    setPhase('ready')
  }

  if (ranked) {
    return (
      <GameFrame rule={RULE} overlay={overlay}>
        <RankList rows={ranked.map((r) => ({ piece: r.piece, text: recordText(r) }))} />
      </GameFrame>
    )
  }

  const piece = order[Math.min(idx, order.length - 1)]
  const question = questions[q]
  const footer =
    phase === 'ready' ? (
      <button key="start" type="button" className="rg-btn" onClick={guard(start)}>
        시작
      </button>
    ) : phase === 'done' ? (
      <NextButton key="next" last={idx + 1 >= order.length} onNext={guard(next)} />
    ) : null

  return (
    <GameFrame rule={RULE} turn={piece} footer={footer}>
      {phase === 'ready' && <p className="rg-note">시작하면 속담 앞부분 표시</p>}
      {phase === 'playing' && (
        <>
          <p className="rg-note" data-testid="progress">
            {q + 1} / {questions.length} · {(shown / 1000).toFixed(1)}초{miss ? ' · 오답 +2초' : ''}
          </p>
          <div className="rg-card proverb-card">
            <span data-testid="question">{question.front}</span>
            <span className="proverb-blank" aria-hidden="true" />
          </div>
          <div className="rg-choices rg-choices-1">
            {question.options.map((o) => (
              <button key={o} type="button" className="rg-choice" onClick={() => answer(o)}>
                {o}
              </button>
            ))}
          </div>
        </>
      )}
      {phase === 'done' && lastRec && (
        <>
          <div className="rg-big">{recordText(lastRec)}</div>
          <p className="rg-note">{lastRec.ms >= MAX_MS ? '시간 초과' : '오답만큼 시간 추가'}</p>
        </>
      )}
    </GameFrame>
  )
}
