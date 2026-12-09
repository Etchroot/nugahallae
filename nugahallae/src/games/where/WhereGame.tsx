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
import {
  ARROW_ON_MS,
  CELLS,
  DIR_NAME,
  DOT_MS,
  JUDGE_MS,
  LIMIT_MS,
  STEP_MS,
  WRONG_MS,
  makeAllRoutes,
  makeRecord,
  recordText,
  watchMs,
  whyText,
} from './logic'
import type { Dir, WhereRecord } from './logic'
import './where.css'

const RULE = '화살표 따라가기. 가장 느리면 벌칙'
const TURN: Record<Dir, number> = { up: 0, right: 90, down: 180, left: 270 }

type Phase = 'ready' | 'dot' | 'arrows' | 'answer' | 'judge' | 'done'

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

export function WhereGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  // 사람마다 새 문제. 문제 수·화살표 수 구성은 모두 같다
  const [allRoutes] = useState(() => makeAllRoutes(rng, order.length))
  const [idx, setIdx] = useState(0)
  const routes = allRoutes[Math.min(idx, allRoutes.length - 1)]
  const [phase, setPhase] = useState<Phase>('ready')
  const [q, setQ] = useState(0)
  const [arrow, setArrow] = useState<Dir | null>(null)
  const [note, setNote] = useState('')
  const [records, setRecords] = useState<WhereRecord[]>([])
  const [last, setLast] = useState<WhereRecord | null>(null)
  const phaseRef = useRef<Phase>('ready')
  const run = useRef({ q: 0, ms: 0, wrong: 0, t0: 0 })
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const { guard, prime } = useScreenGuard(now)

  const { ranked, overlay, finish } = useRecordFinish<WhereRecord>({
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

  function showRoute(n: number) {
    const route = routes[n]
    run.current.q = n
    setQ(n)
    setArrow(null)
    setP('dot')
    later(() => setP('arrows'), DOT_MS)
    route.moves.forEach((dir, k) => {
      later(() => {
        setArrow(dir)
        playSfx('tick')
      }, DOT_MS + k * STEP_MS)
      later(() => setArrow(null), DOT_MS + k * STEP_MS + ARROW_ON_MS)
    })
    later(() => {
      run.current.t0 = now()
      setNote('')
      setP('answer')
      later(() => answer(null), LIMIT_MS)
    }, watchMs(route))
  }

  /** cell이 null이면 시간 초과 */
  function answer(cell: number | null) {
    if (phaseRef.current !== 'answer') return
    clearTimers()
    const r = run.current
    r.ms += Math.min(LIMIT_MS, Math.max(0, now() - r.t0))
    if (cell === routes[r.q].end) {
      playSfx('pop')
      setNote('정답')
    } else {
      r.wrong += 1
      r.ms += WRONG_MS
      playSfx('buzz')
      setNote(cell === null ? '시간 초과 +3초' : '오답 +3초')
    }
    // 판정을 잠깐 따로 보여 준 뒤 다음 문제(마지막 문제도 판정이 보인다)
    setP('judge')
    later(() => {
      if (r.q + 1 < routes.length) {
        showRoute(r.q + 1)
        return
      }
      const rec = makeRecord(order[idx], r.ms, r.wrong)
      playSfx('record')
      prime()
      setRecords((rs) => [...rs, rec])
      setLast(rec)
      setP('done')
    }, JUDGE_MS)
  }

  const start = () => {
    if (phaseRef.current !== 'ready') return
    run.current = { q: 0, ms: 0, wrong: 0, t0: 0 }
    setNote('')
    setLast(null)
    playSfx('goBeep')
    showRoute(0)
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

  const route = routes[q]
  const progress = `${q + 1} / ${routes.length}`
  const status =
    phase === 'ready'
      ? '점 자리에서 화살표대로 옮기기'
      : phase === 'dot'
        ? `${progress} · 시작 자리 보기`
        : phase === 'arrows'
          ? `${progress} · 화살표대로 옮기기`
          : phase === 'answer'
            ? `${progress} · 마지막 자리 누르기`
            : phase === 'judge'
              ? `${progress} · ${note}`
              : last
              ? recordText(last)
              : ''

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
      <div className="rg-note" data-testid="where-status">
        {status}
      </div>
      <div className="where-arrow" data-testid="where-arrow" data-dir={arrow ?? ''}>
        {arrow && (
          <svg
            role="img"
            aria-label={DIR_NAME[arrow]}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ transform: `rotate(${TURN[arrow]}deg)` }}
          >
            <path d="M12 20V4M5 11l7-7 7 7" />
          </svg>
        )}
      </div>
      <div className={'where-board' + (phase === 'answer' ? ' where-live' : '')}>
        {Array.from({ length: CELLS }, (_, i) => (
          <button
            key={i}
            type="button"
            data-testid={`where-cell-${i}`}
            aria-label={`칸 ${i + 1}`}
            className={'where-cell' + (phase === 'judge' && i === route.end ? ' where-right' : '')}
            {...tap(() => answer(i))}
          >
            {phase === 'dot' && i === route.start ? <span className="where-dot" data-testid="where-dot" /> : null}
          </button>
        ))}
      </div>
    </GameFrame>
  )
}
