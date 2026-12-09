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
import { MAX_MS, PENALTY_MS, makeQuestionSets, makeRecord, recordText, whyText } from './logic'
import type { ShadowRecord } from './logic'
import './shadow.css'

const RULE = '그림자 주인 맞히기. 가장 느리면 벌칙'
const TICK_MS = 100
const PENALTY_SEC = PENALTY_MS / 1000
/** 고른 뒤 원래 그림을 보여 주는 시간. 기록에는 들어가지 않는다 */
export const REVEAL_MS = 700

type Phase = 'ready' | 'playing' | 'done'

export function ShadowGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  // 고를 때마다 정답이 공개되므로 사람마다 다른 그림을 낸다
  const [sets] = useState(() => makeQuestionSets(rng, order.length))
  const [idx, setIdx] = useState(0)
  const questions = sets[Math.min(idx, sets.length - 1)]
  const [phase, setPhase] = useState<Phase>('ready')
  const [q, setQ] = useState(0)
  const [shown, setShown] = useState(0)
  /** 방금 고른 보기. null이 아니면 원래 그림을 보여 주는 중 */
  const [picked, setPicked] = useState<string | null>(null)
  const [records, setRecords] = useState<ShadowRecord[]>([])
  const [lastRec, setLastRec] = useState<ShadowRecord | null>(null)
  const [wrongs, setWrongs] = useState(0)
  // acc: 지금 문제 전까지 쌓인 시간(벌점 포함), qStart: 지금 문제가 나온 시각
  const run = useRef({ phase: 'ready' as Phase, acc: 0, qStart: 0, q: 0, revealing: false })
  const interval = useRef<ReturnType<typeof setInterval> | null>(null)
  const reveal = useRef<ReturnType<typeof setTimeout> | null>(null)
  const { guard, prime } = useScreenGuard(now)

  const { ranked, overlay, finish } = useRecordFinish<ShadowRecord>({
    onFinish,
    rng,
    score: (r) => r.ms,
    worse: 'higher',
    why: whyText,
  })

  const stopTimers = () => {
    if (interval.current !== null) clearInterval(interval.current)
    if (reveal.current !== null) clearTimeout(reveal.current)
    interval.current = null
    reveal.current = null
  }
  useEffect(() => stopTimers, [])

  const elapsed = () => run.current.acc + (run.current.revealing ? 0 : now() - run.current.qStart)

  const end = (ms: number) => {
    stopTimers()
    run.current.phase = 'done'
    const rec = makeRecord(order[idx], ms)
    playSfx('record')
    prime()
    setRecords((rs) => [...rs, rec])
    setLastRec(rec)
    setPicked(null)
    setPhase('done')
  }

  const start = () => {
    if (run.current.phase !== 'ready') return
    run.current = { phase: 'playing', acc: 0, qStart: now(), q: 0, revealing: false }
    playSfx('goBeep')
    setQ(0)
    setShown(0)
    setPicked(null)
    setWrongs(0)
    setPhase('playing')
    interval.current = setInterval(() => {
      if (run.current.revealing) return
      const e = elapsed()
      if (e >= MAX_MS) end(MAX_MS)
      else setShown(e)
    }, TICK_MS)
  }

  const advance = () => {
    reveal.current = null
    const r = run.current
    if (r.phase !== 'playing') return
    if (r.acc >= MAX_MS || r.q + 1 >= questions.length) {
      end(Math.min(r.acc, MAX_MS))
      return
    }
    r.q += 1
    r.qStart = now()
    r.revealing = false
    setQ(r.q)
    setPicked(null)
  }

  const answer = (option: string) => {
    const r = run.current
    if (r.phase !== 'playing' || r.revealing) return
    const ok = questions[r.q].name === option
    r.acc += now() - r.qStart + (ok ? 0 : PENALTY_MS)
    r.revealing = true
    if (!ok) setWrongs((n) => n + 1)
    playSfx(ok ? 'success' : 'buzz')
    setPicked(option)
    setShown(Math.min(r.acc, MAX_MS))
    reveal.current = setTimeout(advance, REVEAL_MS)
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
  const wrong = picked !== null && picked !== question.name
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
      {phase === 'ready' && <p className="rg-note">시작 누르면 그림자 표시</p>}
      {phase === 'playing' && (
        <>
          <p className="rg-note" data-testid="progress">
            {q + 1} / {questions.length} · {(shown / 1000).toFixed(1)}초{wrong ? ` · 오답 +${PENALTY_SEC}초` : ''}
          </p>
          <div
            className={'shadow-pic' + (picked !== null ? ' shadow-lit' : '')}
            data-testid="picture"
            role="img"
            aria-label={picked !== null ? question.name : '그림자'}
          >
            {question.emoji}
          </div>
          <div className="rg-choices">
            {question.options.map((o) => (
              <button
                key={o}
                type="button"
                className={
                  'rg-choice' +
                  (picked !== null && o === question.name ? ' shadow-right' : '') +
                  (wrong && o === picked ? ' shadow-wrong' : '')
                }
                onClick={() => answer(o)}
              >
                {o}
              </button>
            ))}
          </div>
        </>
      )}
      {phase === 'done' && lastRec && (
        <>
          <div className="rg-big">{recordText(lastRec)}</div>
          <p className="rg-note" data-testid="done-note">
            {lastRec.ms >= MAX_MS ? '시간 종료' : wrongs > 0 ? `오답 ${wrongs}번 +${wrongs * PENALTY_SEC}초` : ''}
          </p>
        </>
      )}
    </GameFrame>
  )
}
