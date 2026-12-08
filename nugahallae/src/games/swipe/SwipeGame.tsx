import { useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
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
  MAX_MS,
  QUESTIONS,
  expectedDir,
  keyDir,
  makeQuestions,
  makeRecord,
  makeTimeoutRecord,
  recordText,
  swipeDir,
  whyText,
} from './logic'
import type { Dir, SwipeRecord } from './logic'
import './swipe.css'

const RULE = '파랑은 그대로, 빨강은 반대로. 가장 느리면 벌칙'
/** 틀렸을 때 '+1초' 표시가 남아 있는 시간 */
const MISS_SHOW_MS = 700
const ANGLE: Record<Dir, number> = { up: 0, right: 90, down: 180, left: 270 }
const DIR_NAME: Record<Dir, string> = { up: '위', right: '오른쪽', down: '아래', left: '왼쪽' }

type Phase = 'ready' | 'running' | 'done'

export function SwipeGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  // 문제는 한 번만 만들어 모두에게 똑같이 낸다
  const [questions] = useState(() => makeQuestions(rng))
  const [idx, setIdx] = useState(0)
  const [phase, setPhase] = useState<Phase>('ready')
  const [q, setQ] = useState(0)
  const [miss, setMiss] = useState(false)
  const [records, setRecords] = useState<SwipeRecord[]>([])
  const [lastRec, setLastRec] = useState<SwipeRecord | null>(null)
  const phaseRef = useRef<Phase>('ready')
  const qRef = useRef(0)
  const wrong = useRef(0)
  const t0 = useRef(0)
  const down = useRef<{ id: number; x: number; y: number } | null>(null)
  const capTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const missTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const { guard, prime } = useScreenGuard(now)

  const { ranked, overlay, finish } = useRecordFinish<SwipeRecord>({
    onFinish,
    rng,
    score: (r) => r.ms,
    worse: 'higher',
    why: whyText,
  })

  const clearTimers = () => {
    if (capTimer.current !== null) clearTimeout(capTimer.current)
    if (missTimer.current !== null) clearTimeout(missTimer.current)
    capTimer.current = null
    missTimer.current = null
  }
  useEffect(() => clearTimers, [])

  const setP = (p: Phase) => {
    phaseRef.current = p
    setPhase(p)
  }

  const end = (rec: SwipeRecord) => {
    clearTimers()
    down.current = null
    playSfx('record')
    prime()
    setRecords((rs) => [...rs, rec])
    setLastRec(rec)
    setMiss(false)
    setP('done')
  }
  const endRef = useRef(end)
  endRef.current = end

  const start = () => {
    if (phaseRef.current !== 'ready') return
    qRef.current = 0
    wrong.current = 0
    setQ(0)
    setMiss(false)
    setLastRec(null)
    playSfx('goBeep')
    t0.current = now()
    setP('running')
    capTimer.current = setTimeout(() => {
      if (phaseRef.current !== 'running') return
      endRef.current(makeTimeoutRecord(order[idx], wrong.current, QUESTIONS - qRef.current))
    }, MAX_MS)
  }

  const answer = (dir: Dir) => {
    if (phaseRef.current !== 'running') return
    const ok = dir === expectedDir(questions[qRef.current])
    if (ok) {
      playSfx('tapSoft')
      setMiss(false)
    } else {
      wrong.current += 1
      playSfx('buzz')
      setMiss(true)
      if (missTimer.current !== null) clearTimeout(missTimer.current)
      missTimer.current = setTimeout(() => setMiss(false), MISS_SHOW_MS)
    }
    qRef.current += 1
    if (qRef.current >= QUESTIONS) {
      end(makeRecord(order[idx], now() - t0.current, wrong.current))
      return
    }
    setQ(qRef.current)
  }
  const answerRef = useRef(answer)
  answerRef.current = answer

  // 방향키로도 답할 수 있다
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return
      const d = keyDir(e.key)
      if (!d || phaseRef.current !== 'running') return
      e.preventDefault()
      answerRef.current(d)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (phaseRef.current !== 'running' || down.current) return
    down.current = { id: e.pointerId, x: e.clientX, y: e.clientY }
    e.currentTarget.setPointerCapture?.(e.pointerId)
  }
  const onUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = down.current
    if (!d || d.id !== e.pointerId) return
    down.current = null
    const dir = swipeDir(e.clientX - d.x, e.clientY - d.y)
    if (dir) answer(dir)
  }
  const onCancel = () => {
    down.current = null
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
    setP('ready')
  }

  const piece: Piece = order[Math.min(idx, order.length - 1)]
  const isLast = idx + 1 >= order.length

  if (ranked) {
    return (
      <div className="rg-root">
        <div className="rg-bar">{RULE}</div>
        <RankList rows={ranked.map((r) => ({ piece: r.piece, text: recordText(r) }))} />
        {overlay && (
          <div className="rg-overlay" role="status">
            {overlay}
          </div>
        )}
      </div>
    )
  }

  const cur = questions[Math.min(q, QUESTIONS - 1)]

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
      <div
        className="swipe-pad"
        data-testid="swipe-pad"
        onPointerDown={onDown}
        onPointerUp={onUp}
        onPointerCancel={onCancel}
        onContextMenu={(e) => e.preventDefault()}
      >
        {phase === 'running' && (
          <>
            <div className="swipe-count">
              {q + 1} / {QUESTIONS}
            </div>
            <svg
              className={'swipe-arrow ' + (cur.red ? 'swipe-red' : 'swipe-blue')}
              data-testid="swipe-arrow"
              data-dir={cur.dir}
              data-red={cur.red ? '1' : '0'}
              role="img"
              aria-label={`${cur.red ? '빨간' : '파란'} 화살표 ${DIR_NAME[cur.dir]}`}
              viewBox="0 0 100 100"
            >
              {/* 색을 구분하기 어려워도 알 수 있게: 파랑은 채운 화살표, 빨강은 테두리만 */}
              <path
                d="M50 10 L86 50 H64 V90 H36 V50 H14 Z"
                transform={`rotate(${ANGLE[cur.dir]} 50 50)`}
                fill={cur.red ? 'none' : 'currentColor'}
                stroke="currentColor"
                strokeWidth="7"
                strokeLinejoin="round"
              />
            </svg>
            <div className="swipe-miss" role="status">
              {miss ? '오답 +1초' : ''}
            </div>
          </>
        )}
        {phase === 'ready' && <div className="rg-note">화살표가 나오면 화면 밀기</div>}
        {phase === 'done' && lastRec && (
          <>
            <div className="rg-big">{recordText(lastRec).replace(/ \(.*$/, '')}</div>
            <div className="rg-note">
              {lastRec.timeout ? '시간 초과' : lastRec.wrong > 0 ? `실수 ${lastRec.wrong}번 포함` : '실수 없음'}
            </div>
          </>
        )}
      </div>
    </GameFrame>
  )
}
