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
import { LIMIT_MS, WRONG_MS, colorOf, makeRecord, makeRounds, recordText, whyText } from './logic'
import type { OddRecord } from './logic'
import './oddone.css'

const RULE = '밝기가 다른 하나 찾기. 느리면 벌칙'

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

export function OddoneGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  // 사람마다 색과 위치를 새로 뽑는다(칸 수·밝기 차이는 같아 난이도는 같다). 앞사람 화면을 봐도 외울 수 없다
  const [allRounds] = useState(() => order.map(() => makeRounds(rng)))
  const [idx, setIdx] = useState(0)
  const rounds = allRounds[Math.min(idx, order.length - 1)]
  const [phase, setPhase] = useState<Phase>('ready')
  const [q, setQ] = useState(0)
  const [note, setNote] = useState('')
  const [records, setRecords] = useState<OddRecord[]>([])
  const [last, setLast] = useState<OddRecord | null>(null)
  const phaseRef = useRef<Phase>('ready')
  const run = useRef({ q: 0, ms: 0, wrong: 0, t0: 0 })
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const { guard, prime } = useScreenGuard(now)

  const { ranked, overlay, finish } = useRecordFinish<OddRecord>({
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

  function ask(n: number) {
    run.current.q = n
    run.current.t0 = now()
    setQ(n)
    timers.current.push(setTimeout(() => leave(true), LIMIT_MS))
  }

  /** 이 문제를 끝내고 다음으로. timedOut이면 못 찾고 시간이 다 된 것 */
  function leave(timedOut: boolean) {
    if (phaseRef.current !== 'play') return
    clearTimers()
    const r = run.current
    r.ms += Math.min(LIMIT_MS, Math.max(0, now() - r.t0))
    if (timedOut) {
      r.wrong += 1
      r.ms += WRONG_MS
      playSfx('buzz')
      setNote('시간 초과 +1초')
    } else {
      playSfx('pop')
      setNote('')
    }
    if (r.q + 1 < rounds.length) {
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

  const pick = (i: number) => {
    if (phaseRef.current !== 'play') return
    const r = run.current
    if (i === rounds[r.q].oddIndex) {
      leave(false)
      return
    }
    // 틀린 칸: 시간만 더하고 같은 문제를 계속 푼다
    r.wrong += 1
    r.ms += WRONG_MS
    playSfx('buzz')
    setNote('오답 +1초')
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

  const round = rounds[q]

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
      {phase === 'ready' && <div className="rg-note">밝기가 다른 네모 하나 누르기</div>}
      {phase === 'done' && last && (
        <>
          <div className="rg-big" data-testid="oddone-record">
            {(last.ms / 1000).toFixed(2)}초
          </div>
          <div className="rg-note">{last.wrong > 0 ? `더해진 시간 ${last.wrong}초` : '오답 없음'}</div>
        </>
      )}
      {phase === 'play' && (
        <>
          <div className="rg-note" data-testid="oddone-status">
            {q + 1} / {rounds.length}
            {note ? ` · ${note}` : ''}
          </div>
          <div
            className="oddone-board"
            style={{ gridTemplateColumns: `repeat(${round.size}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: round.size * round.size }, (_, i) => (
              <button
                key={i}
                type="button"
                data-testid={`oddone-cell-${i}`}
                aria-label={`네모 ${i + 1}`}
                className="oddone-cell"
                style={{ background: colorOf(round, i) }}
                {...tap(() => pick(i))}
              />
            ))}
          </div>
        </>
      )}
    </GameFrame>
  )
}
