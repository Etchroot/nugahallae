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
import { START_D, makePuzzle, makeRecord, maxHoldMs, recordText, sizeAt, whyText } from './logic'
import type { InflateRecord } from './logic'
import './inflate.css'

const TICK_MS = 16
const RULE = '테두리만큼 불기. 가장 다르면 벌칙'

type Phase = 'ready' | 'holding' | 'done'

export function InflateGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  const [puzzle] = useState(() => makePuzzle(rng))
  const [idx, setIdx] = useState(0)
  const [phase, setPhase] = useState<Phase>('ready')
  const [size, setSize] = useState(START_D)
  const [records, setRecords] = useState<InflateRecord[]>([])
  const [lastRec, setLastRec] = useState<InflateRecord | null>(null)
  const [retry, setRetry] = useState(false)
  const phaseRef = useRef<Phase>('ready')
  const idxRef = useRef(0)
  const t0 = useRef(0)
  const interval = useRef<ReturnType<typeof setInterval> | null>(null)
  const { guard, prime } = useScreenGuard(now)

  const { ranked, overlay, finish } = useRecordFinish<InflateRecord>({
    onFinish,
    rng,
    score: (r) => r.pct,
    worse: 'higher',
    why: whyText,
  })

  const setP = (p: Phase) => {
    phaseRef.current = p
    setPhase(p)
  }

  // 손을 떼는 순간의 크기로 확정한다(한 번만)
  const release = useRef(() => {})
  release.current = () => {
    if (phaseRef.current !== 'holding') return
    stopHold()
    const d = sizeAt(puzzle, now() - t0.current)
    const rec = makeRecord(order[idxRef.current], puzzle, d)
    playSfx('stopClick')
    playSfx('record')
    prime()
    setSize(d)
    setRecords((rs) => [...rs, rec])
    setLastRec(rec)
    setP('done')
  }

  // 버튼 밖에서 손을 떼도 놓치지 않게, 누르는 동안에는 window에서 듣는다
  const onUp = useRef(() => release.current())
  const stopHold = () => {
    if (interval.current !== null) clearInterval(interval.current)
    interval.current = null
    window.removeEventListener('pointerup', onUp.current)
    window.removeEventListener('pointercancel', onUp.current)
  }
  useEffect(() => stopHold, [])

  // 백그라운드로 가면 누르던 시도는 무효 → 같은 사람이 다시
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState !== 'hidden' || phaseRef.current !== 'holding') return
      stopHold()
      setSize(START_D)
      setRetry(true)
      setP('ready')
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  const press = () => {
    if (phaseRef.current !== 'ready') return
    t0.current = now()
    setRetry(false)
    setP('holding')
    playSfx('tapSoft')
    window.addEventListener('pointerup', onUp.current)
    window.addEventListener('pointercancel', onUp.current)
    const limit = maxHoldMs(puzzle)
    interval.current = setInterval(() => {
      const held = now() - t0.current
      setSize(sizeAt(puzzle, held))
      if (held >= limit) release.current()
    }, TICK_MS)
  }

  const isLast = idx + 1 >= order.length

  const next = () => {
    if (phaseRef.current !== 'done') return
    if (isLast) {
      finish(records)
      return
    }
    idxRef.current = idx + 1
    setIdx(idx + 1)
    setLastRec(null)
    setSize(START_D)
    setP('ready')
  }

  if (ranked) {
    return (
      <GameFrame rule={RULE} overlay={overlay}>
        <RankList rows={ranked.map((r) => ({ piece: r.piece, text: recordText(r) }))} />
      </GameFrame>
    )
  }

  const piece = order[idx]
  let note = '꾹 눌렀다가 테두리에서 떼기'
  if (lastRec) note = recordText(lastRec)
  else if (phase === 'holding') note = '딱 맞을 때 손 떼기'
  else if (retry) note = '다시 하기'

  return (
    <GameFrame
      rule={RULE}
      turn={piece}
      footer={
        phase === 'done' ? (
          <NextButton key="next" last={isLast} onNext={guard(next)} />
        ) : (
          <button
            key="hold"
            type="button"
            className="rg-btn rg-danger inflate-hold"
            onPointerDown={guard(press)}
            onKeyDown={(e) => {
              if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
                e.preventDefault()
                guard(press)()
              }
            }}
            onKeyUp={(e) => {
              if (e.key === 'Enter' || e.key === ' ') release.current()
            }}
            onContextMenu={(e) => e.preventDefault()}
          >
            꾹 누르기
          </button>
        )
      }
    >
      <div className="inflate-box" aria-hidden="true">
        <div
          className="inflate-balloon"
          data-testid="inflate-balloon"
          data-size={size.toFixed(4)}
          style={{ width: `${size * 100}%`, height: `${size * 100}%`, background: piece.color }}
        />
        <div
          className="inflate-target"
          data-testid="inflate-target"
          style={{ width: `${puzzle.target * 100}%`, height: `${puzzle.target * 100}%` }}
        />
      </div>
      <div className="rg-note" role="status">
        {note}
      </div>
    </GameFrame>
  )
}
