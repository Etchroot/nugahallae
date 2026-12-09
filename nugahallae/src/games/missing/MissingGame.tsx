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
import { LIMIT_MS, SHOWN, SHOW_MS, WRONG_MS, makeQuestionSets, makeRecord, recordText, whyText } from './logic'
import type { MissingRecord } from './logic'
import './missing.css'

const RULE = '사라진 그림 찾기. 느리면 벌칙'

type Phase = 'ready' | 'show' | 'answer' | 'done'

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

export function MissingGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  const [sets] = useState(() => makeQuestionSets(rng, order.length))
  const [idx, setIdx] = useState(0)
  // 지금 사람의 문제(사람마다 다른 그림)
  const questions = sets[Math.min(idx, sets.length - 1)]
  const [phase, setPhase] = useState<Phase>('ready')
  const [q, setQ] = useState(0)
  const [note, setNote] = useState('')
  const [records, setRecords] = useState<MissingRecord[]>([])
  const [last, setLast] = useState<MissingRecord | null>(null)
  const phaseRef = useRef<Phase>('ready')
  const run = useRef({ q: 0, ms: 0, wrong: 0, t0: 0 })
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const { guard, prime } = useScreenGuard(now)

  const { ranked, overlay, finish } = useRecordFinish<MissingRecord>({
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
  const later = (fn: () => void, ms: number) => {
    timers.current.push(setTimeout(fn, ms))
  }
  const setP = (p: Phase) => {
    phaseRef.current = p
    setPhase(p)
  }

  function showQuestion(n: number) {
    run.current.q = n
    setQ(n)
    setP('show')
    later(() => {
      run.current.t0 = now()
      setP('answer')
      later(() => answer(null), LIMIT_MS)
    }, SHOW_MS)
  }

  /** opt가 null이면 시간 초과 */
  function answer(opt: string | null) {
    if (phaseRef.current !== 'answer') return
    clearTimers()
    const r = run.current
    r.ms += Math.min(LIMIT_MS, Math.max(0, now() - r.t0))
    if (opt === questions[r.q].gone) {
      playSfx('pop')
      setNote('')
    } else {
      r.wrong += 1
      r.ms += WRONG_MS
      playSfx('buzz')
      setNote(opt === null ? '시간 초과 +2초' : '오답 +2초')
    }
    if (r.q + 1 < questions.length) {
      showQuestion(r.q + 1)
      return
    }
    const rec = makeRecord(order[idx], r.ms, r.wrong)
    playSfx('record')
    prime()
    setRecords((rs) => [...rs, rec])
    setLast(rec)
    setP('done')
  }

  const start = () => {
    if (phaseRef.current !== 'ready') return
    run.current = { q: 0, ms: 0, wrong: 0, t0: 0 }
    setNote('')
    setLast(null)
    playSfx('goBeep')
    showQuestion(0)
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

  const cur = questions[q]
  const playing = phase === 'show' || phase === 'answer'
  const items = phase === 'answer' ? cur.after : cur.shown
  const progress = `${q + 1} / ${questions.length}`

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
      {phase === 'ready' && <div className="rg-note">그림 여섯 개를 2초 동안 표시</div>}
      {phase === 'done' && last && (
        <>
          <div className="rg-big" data-testid="missing-record">
            {(last.ms / 1000).toFixed(2)}초
          </div>
          <div className="rg-note">{last.wrong > 0 ? `틀린 문제 ${last.wrong}개` : '모두 정답'}</div>
        </>
      )}
      {playing && (
        <>
          <div className="rg-note" data-testid="missing-status">
            {phase === 'show' ? `${progress} · ${note || '그림 기억하기'}` : `${progress} · 사라진 그림 선택`}
          </div>
          <div className="missing-tray" data-testid="missing-tray">
            {Array.from({ length: SHOWN }, (_, k) => (
              <span key={k} className="missing-item">
                {items[k] ?? ''}
              </span>
            ))}
          </div>
          <div className={'missing-pick' + (phase === 'answer' ? '' : ' missing-hide')}>보기</div>
          <div className={'rg-choices' + (phase === 'answer' ? '' : ' missing-hide')}>
            {cur.options.map((o, k) => (
              <button
                key={o}
                type="button"
                data-testid={`missing-opt-${k}`}
                aria-label={`보기 ${k + 1}: ${o}`}
                className="rg-choice missing-opt"
                {...tap(() => answer(o))}
              >
                {o}
              </button>
            ))}
          </div>
        </>
      )}
    </GameFrame>
  )
}
