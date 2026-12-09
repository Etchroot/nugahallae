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
import { MAX_MS, makeQuestionSets, makeRecord, recordText, scoreOf, whyText } from './logic'
import type { OxRecord } from './logic'
import './ox.css'

const RULE = '맞으면 O, 틀리면 X. 적게 맞히거나 느리면 벌칙'
const TICK_MS = 100
/** 같은 자리의 버튼을 연달아 눌러 다음 문제까지 답해 버리는 것을 막는다 */
export const ANSWER_LOCK_MS = 150

type Phase = 'ready' | 'playing' | 'done'

export function OxGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  const [sets] = useState(() => makeQuestionSets(order.length, rng))
  const [idx, setIdx] = useState(0)
  const questions = sets[Math.min(idx, order.length - 1)]
  const [phase, setPhase] = useState<Phase>('ready')
  const [q, setQ] = useState(0)
  const [shown, setShown] = useState(0)
  const [feed, setFeed] = useState<boolean | null>(null)
  const [records, setRecords] = useState<OxRecord[]>([])
  const [lastRec, setLastRec] = useState<OxRecord | null>(null)
  const run = useRef({ phase: 'ready' as Phase, t0: 0, q: 0, correct: 0, lastAt: Number.NEGATIVE_INFINITY })
  const interval = useRef<ReturnType<typeof setInterval> | null>(null)
  const { guard, prime } = useScreenGuard(now)

  const { ranked, overlay, finish } = useRecordFinish<OxRecord>({
    onFinish,
    rng,
    score: scoreOf,
    worse: 'higher',
    why: (r) => whyText(r, records),
  })

  const stopTick = () => {
    if (interval.current !== null) clearInterval(interval.current)
    interval.current = null
  }
  useEffect(() => stopTick, [])

  const end = (ms: number) => {
    stopTick()
    run.current.phase = 'done'
    const rec = makeRecord(order[idx], run.current.correct, ms)
    playSfx('record')
    prime()
    setRecords((rs) => [...rs, rec])
    setLastRec(rec)
    setPhase('done')
  }

  const start = () => {
    if (run.current.phase !== 'ready') return
    run.current = { phase: 'playing', t0: now(), q: 0, correct: 0, lastAt: Number.NEGATIVE_INFINITY }
    playSfx('goBeep')
    setQ(0)
    setShown(0)
    setFeed(null)
    setPhase('playing')
    interval.current = setInterval(() => {
      const e = now() - run.current.t0
      if (e >= MAX_MS) end(MAX_MS)
      else setShown(e)
    }, TICK_MS)
  }

  const answer = (value: boolean) => {
    const r = run.current
    if (r.phase !== 'playing') return
    const t = now()
    if (t - r.lastAt < ANSWER_LOCK_MS) return
    r.lastAt = t
    const ok = questions[r.q].answer === value
    if (ok) r.correct += 1
    playSfx(ok ? 'pop' : 'buzz')
    setFeed(ok)
    const e = t - r.t0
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
    setFeed(null)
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
      {phase === 'ready' && <p className="rg-note">시작하면 첫 문장 표시</p>}
      {phase === 'playing' && (
        <>
          <p className="rg-note" data-testid="progress">
            {q + 1} / {questions.length} · {(shown / 1000).toFixed(1)}초
            {feed === null ? '' : feed ? ' · 앞 문제 정답' : ' · 앞 문제 오답'}
          </p>
          <div className="rg-card ox-card" data-testid="question">
            {questions[q].text}
          </div>
          <div className="rg-choices">
            <button type="button" className="rg-choice ox-btn ox-o" aria-label="O 맞아요" onClick={() => answer(true)}>
              O
            </button>
            <button type="button" className="rg-choice ox-btn ox-x" aria-label="X 틀려요" onClick={() => answer(false)}>
              X
            </button>
          </div>
        </>
      )}
      {phase === 'done' && lastRec && (
        <>
          <div className="rg-big">
            {questions.length}개 중 {lastRec.correct}개
          </div>
          <p className="rg-note">{lastRec.ms >= MAX_MS ? '시간 초과' : `${(lastRec.ms / 1000).toFixed(2)}초 걸림`}</p>
        </>
      )}
    </GameFrame>
  )
}
