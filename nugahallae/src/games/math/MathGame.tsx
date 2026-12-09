import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import type { GameProps } from '../types'
import { defaultRng } from '../../domain/rng'
import type { Rng } from '../../domain/rng'
import { playSfx } from '../../platform/sound'
import { GameFrame } from '../shared/GameFrame'
import { NextButton } from '../shared/NextButton'
import { RankList } from '../shared/RankList'
import { useRecordFinish } from '../shared/useRecordFinish'
import { useScreenGuard } from '../shared/useScreenGuard'
import { LIMIT_MS, WRONG_MS, makeProblemSets, makeRecord, pushDigit, recordText, whyText } from './logic'
import type { MathRecord } from './logic'
import './math.css'

const RULE = '다섯 문제 암산. 느리면 벌칙'
const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9]

type Phase = 'ready' | 'play' | 'done'

function tap(fn: () => void) {
  return {
    onPointerDown: () => fn(),
    onKeyDown: (e: KeyboardEvent) => {
      if ((e.key !== 'Enter' && e.key !== ' ') || e.repeat) return
      e.preventDefault()
      fn()
    },
  }
}

export function MathGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  const [sets] = useState(() => makeProblemSets(rng, order.length))
  const [idx, setIdx] = useState(0)
  // 지금 사람의 문제(사람마다 다른 수)
  const problems = sets[Math.min(idx, sets.length - 1)]
  const [phase, setPhase] = useState<Phase>('ready')
  const [q, setQ] = useState(0)
  const [input, setInput] = useState('')
  const [note, setNote] = useState('')
  const [records, setRecords] = useState<MathRecord[]>([])
  const [last, setLast] = useState<MathRecord | null>(null)
  const phaseRef = useRef<Phase>('ready')
  const inputRef = useRef('')
  const run = useRef({ q: 0, ms: 0, wrong: 0, t0: 0 })
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const { guard, prime } = useScreenGuard(now)

  const { ranked, overlay, finish } = useRecordFinish<MathRecord>({
    onFinish,
    rng,
    score: (r) => r.ms,
    worse: 'higher',
    why: whyText,
  })

  const clearTimers = () => {
    timers.current.forEach(clearTimeout)
    timers.current.length = 0
  }
  useEffect(() => {
    const list = timers.current
    return () => {
      list.forEach(clearTimeout)
      list.length = 0
    }
  }, [])
  const setP = (p: Phase) => {
    phaseRef.current = p
    setPhase(p)
  }
  const setIn = (v: string) => {
    inputRef.current = v
    setInput(v)
  }

  function ask(n: number) {
    run.current.q = n
    run.current.t0 = now()
    setQ(n)
    setIn('')
    timers.current.push(setTimeout(() => answer(null), LIMIT_MS))
  }

  /** value가 null이면 시간 초과 */
  function answer(value: number | null) {
    if (phaseRef.current !== 'play') return
    clearTimers()
    const r = run.current
    r.ms += Math.min(LIMIT_MS, Math.max(0, now() - r.t0))
    if (value === problems[r.q].answer) {
      playSfx('pop')
      setNote('')
    } else {
      r.wrong += 1
      r.ms += WRONG_MS
      playSfx('buzz')
      setNote(value === null ? '시간 초과 +2초' : '오답 +2초')
    }
    if (r.q + 1 < problems.length) {
      ask(r.q + 1)
      return
    }
    const rec = makeRecord(order[idx], r.ms, r.wrong)
    playSfx('record')
    prime()
    setRecords((rs) => [...rs, rec])
    setLast(rec)
    setP('done')
  }

  const digit = (d: number) => {
    if (phaseRef.current !== 'play') return
    playSfx('tapSoft')
    setIn(pushDigit(inputRef.current, d))
  }
  const erase = () => {
    if (phaseRef.current !== 'play') return
    setIn(inputRef.current.slice(0, -1))
  }
  const confirm = () => {
    if (phaseRef.current !== 'play' || inputRef.current === '') return
    answer(Number(inputRef.current))
  }

  const start = () => {
    if (phaseRef.current !== 'ready') return
    run.current = { q: 0, ms: 0, wrong: 0, t0: 0 }
    setNote('')
    setLast(null)
    playSfx('goBeep')
    setP('play')
    ask(0)
  }

  const next = () => {
    if (phaseRef.current !== 'done') return
    if (idx + 1 >= order.length) {
      finish(records)
      return
    }
    setIdx(idx + 1)
    setLast(null)
    setNote('')
    setP('ready')
  }

  if (ranked) {
    return (
      <GameFrame rule={RULE} overlay={overlay}>
        <RankList rows={ranked.map((r) => ({ piece: r.piece, text: recordText(r) }))} />
      </GameFrame>
    )
  }

  return (
    <GameFrame
      rule={RULE}
      turn={order[Math.min(idx, order.length - 1)]}
      footer={
        phase === 'ready' ? (
          <button key="start" type="button" className="rg-btn" onClick={guard(start)}>
            시작
          </button>
        ) : phase === 'done' ? (
          <NextButton key="next" last={idx + 1 >= order.length} onNext={guard(next)} />
        ) : null
      }
    >
      {phase === 'ready' && <div className="rg-note">숫자판으로 답 넣고 확인</div>}
      {phase === 'done' && last && (
        <>
          <div className="rg-big" data-testid="math-record">
            {(last.ms / 1000).toFixed(2)}초
          </div>
          <div className="rg-note">{last.wrong > 0 ? `틀린 문제 ${last.wrong}개` : '모두 정답'}</div>
        </>
      )}
      {phase === 'play' && (
        <>
          <div className="rg-note" data-testid="math-status">
            {q + 1} / {problems.length}
            {note ? ` · ${note}` : ''}
          </div>
          <div className="rg-card math-card">
            <span data-testid="math-problem">{problems[q].text}</span>
            <span aria-hidden="true">=</span>
            <span className="math-input" data-testid="math-input" aria-label="내 답">
              {input}
            </span>
          </div>
          <div className="math-pad">
            {DIGITS.map((d) => (
              <button key={d} type="button" className="math-key" {...tap(() => digit(d))}>
                {d}
              </button>
            ))}
            <button type="button" className="math-key math-sub" {...tap(erase)}>
              지우기
            </button>
            <button type="button" className="math-key" {...tap(() => digit(0))}>
              0
            </button>
            <button type="button" className="math-key math-ok" {...tap(confirm)}>
              확인
            </button>
          </div>
        </>
      )}
    </GameFrame>
  )
}
