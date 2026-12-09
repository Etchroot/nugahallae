import { useEffect, useRef, useState } from 'react'
import type { GameProps } from '../types'
import { defaultRng } from '../../domain/rng'
import type { Rng } from '../../domain/rng'
import { playSfx, playTickTrain } from '../../platform/sound'
import { GameFrame } from '../shared/GameFrame'
import { NextButton } from '../shared/NextButton'
import { RankList } from '../shared/RankList'
import { useRecordFinish } from '../shared/useRecordFinish'
import { useScreenGuard } from '../shared/useScreenGuard'
import {
  BEATS,
  FLASH_MS,
  beatTime,
  beatsDue,
  deadlineAt,
  errorOf,
  pickInterval,
  recordText,
  tapOpenAt,
  whyText,
} from './logic'
import type { RhythmRecord } from './logic'
import './rhythm.css'

const TICK_MS = 16
const RULE = '들은 박자대로 누르기. 가장 어긋나면 벌칙'

type Phase = 'ready' | 'running' | 'done'

export function RhythmGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  const [gap] = useState(() => pickInterval(rng))
  const [idx, setIdx] = useState(0)
  const [phase, setPhase] = useState<Phase>('ready')
  const [beats, setBeats] = useState(0)
  const [tapCount, setTapCount] = useState(0)
  const [lit, setLit] = useState(false)
  const [records, setRecords] = useState<RhythmRecord[]>([])
  const [last, setLast] = useState<RhythmRecord | null>(null)
  const [note, setNote] = useState('')
  const phaseRef = useRef<Phase>('ready')
  const beatsRef = useRef(0)
  const taps = useRef<number[]>([])
  const flashAt = useRef(Number.NEGATIVE_INFINITY)
  const t0 = useRef(0)
  const interval = useRef<ReturnType<typeof setInterval> | null>(null)
  const train = useRef<{ stop: () => void } | null>(null)
  const { guard, prime } = useScreenGuard(now)

  const { ranked, overlay, finish } = useRecordFinish<RhythmRecord>({
    onFinish,
    rng,
    score: (r) => r.err,
    worse: 'higher',
    why: whyText,
  })

  const stopTick = () => {
    if (interval.current !== null) clearInterval(interval.current)
    interval.current = null
    train.current?.stop()
    train.current = null
  }
  useEffect(() => stopTick, [])

  const setP = (p: Phase) => {
    phaseRef.current = p
    setPhase(p)
  }
  const reset = () => {
    beatsRef.current = 0
    taps.current = []
    flashAt.current = Number.NEGATIVE_INFINITY
    setBeats(0)
    setTapCount(0)
    setLit(false)
    setLast(null)
  }

  const closeTurn = (timeout: boolean) => {
    stopTick()
    playSfx('record')
    prime()
    const rec: RhythmRecord = { piece: order[idx], err: errorOf(taps.current, gap) }
    setRecords((rs) => [...rs, rec])
    setLast(rec)
    setLit(false)
    setNote(timeout ? '시간 종료' : '')
    setP('done')
  }

  // 화면을 벗어나면 진행 중인 시도는 무효 → 같은 사람이 처음부터 다시
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState !== 'hidden' || phaseRef.current !== 'running') return
      stopTick()
      reset()
      setNote('다시 하기')
      setP('ready')
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  const start = () => {
    if (phaseRef.current !== 'ready') return
    reset()
    setNote('')
    t0.current = now()
    // 소리는 정확한 시각에 미리 걸어 두고, 번쩍임은 같은 시각표를 보고 따로 켠다
    train.current = playTickTrain(
      Array.from({ length: BEATS }, (_, i) => beatTime(gap, i) / 1000),
      'countBeep',
    )
    setP('running')
    interval.current = setInterval(() => {
      const elapsed = now() - t0.current
      const due = beatsDue(gap, elapsed)
      if (due !== beatsRef.current) {
        beatsRef.current = due
        flashAt.current = beatTime(gap, due - 1)
        setBeats(due)
      }
      if (elapsed >= deadlineAt(gap)) {
        closeTurn(true)
        return
      }
      setLit(elapsed - flashAt.current < FLASH_MS)
    }, TICK_MS)
  }

  const tap = () => {
    if (phaseRef.current !== 'running') return
    const elapsed = now() - t0.current
    if (elapsed < tapOpenAt(gap) || elapsed >= deadlineAt(gap)) return
    taps.current = [...taps.current, elapsed]
    flashAt.current = elapsed
    setTapCount(taps.current.length)
    setLit(true)
    if (taps.current.length >= BEATS) closeTurn(false)
  }

  const next = () => {
    if (phaseRef.current !== 'done') return
    if (idx + 1 >= order.length) {
      finish(records)
      return
    }
    setIdx(idx + 1)
    reset()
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

  const piece = order[Math.min(idx, order.length - 1)]
  const isLast = idx + 1 >= order.length
  const listening = phase === 'running' && beats < BEATS
  const tapping = phase === 'running' && beats >= BEATS
  const guideText = last
    ? `${note ? note + ' · ' : ''}${recordText(last)}`
    : listening
      ? '박자 듣기'
      : tapping
        ? '같은 박자로 네 번 누르기'
        : note || '시작 누르면 박자 네 번'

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
      <button
        type="button"
        className={'rhythm-pad' + (lit ? ' rhythm-lit' : '')}
        data-testid="rhythm-pad"
        aria-label="박자 누르기"
        onPointerDown={tap}
        onContextMenu={(e) => e.preventDefault()}
      >
        {tapping ? '누르기' : listening ? '듣기' : ''}
      </button>
      <div className="rhythm-dots" aria-hidden="true">
        {Array.from({ length: BEATS }, (_, i) => (
          <span key={'b' + i} className={'rhythm-dot' + (i < beats ? ' rhythm-heard' : '')} data-testid="rhythm-beat" />
        ))}
        <span className="rhythm-gap" />
        {Array.from({ length: BEATS }, (_, i) => (
          <span
            key={'t' + i}
            className="rhythm-dot"
            data-testid="rhythm-tap"
            data-on={i < tapCount ? 'true' : 'false'}
            style={i < tapCount ? { background: piece.color } : undefined}
          />
        ))}
      </div>
      <div className="rg-note" data-testid="rhythm-note">
        {guideText}
      </div>
    </GameFrame>
  )
}
