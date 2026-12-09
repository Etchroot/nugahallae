import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import type { GameProps } from '../types'
import { PIECES } from '../../domain/pieces'
import { defaultRng } from '../../domain/rng'
import type { Rng } from '../../domain/rng'
import { notePitch, playSfx } from '../../platform/sound'
import { GameFrame } from '../shared/GameFrame'
import { NextButton } from '../shared/NextButton'
import { RankList } from '../shared/RankList'
import { useRecordFinish } from '../shared/useRecordFinish'
import { useScreenGuard } from '../shared/useScreenGuard'
import { LEAD_MS, MAX_LEN, ON_MS, PADS, START_LEN, STEP_MS, judge, makeSequence, recordText, showMs, whyText } from './logic'
import type { SequenceRecord } from './logic'
import './sequence.css'

const RULE = '깜빡인 순서대로 누르기. 가장 짧으면 벌칙'
/** 누른 칸이 잠깐 켜져 있는 시간 */
const PRESS_MS = 160
// 칸 색은 참가자 말 색에서 서로 잘 구분되는 네 가지를 빌려 쓴다(파랑·초록·노랑·빨강)
const PAD_COLORS = ['penguin', 'frog', 'chick', 'tiger'].map(
  (id) => PIECES.find((p) => p.id === id)?.color ?? PIECES[0].color,
)

type Phase = 'ready' | 'show' | 'input' | 'done'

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

export function SequenceGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  // 앞사람 차례에 본 순서를 외워도 소용없게 사람마다 새 순서
  const [seqs] = useState(() => order.map(() => makeSequence(rng)))
  const [idx, setIdx] = useState(0)
  const seq = seqs[Math.min(idx, seqs.length - 1)]
  const [phase, setPhase] = useState<Phase>('ready')
  const [len, setLen] = useState(START_LEN)
  const [pos, setPos] = useState(0)
  const [lit, setLit] = useState<number | null>(null)
  const [records, setRecords] = useState<SequenceRecord[]>([])
  const [last, setLast] = useState<SequenceRecord | null>(null)
  const phaseRef = useRef<Phase>('ready')
  const run = useRef({ len: START_LEN, pos: 0, passed: 0 })
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const { guard, prime } = useScreenGuard(now)

  const { ranked, overlay, finish } = useRecordFinish<SequenceRecord>({
    onFinish,
    rng,
    score: (r) => r.passed,
    worse: 'lower',
    why: whyText,
  })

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
  const beep = (pad: number) => playSfx('note', { pitch: notePitch(pad) })

  function show(n: number) {
    run.current.len = n
    run.current.pos = 0
    setLen(n)
    setPos(0)
    setP('show')
    for (let k = 0; k < n; k++) {
      later(() => {
        setLit(seq[k])
        beep(seq[k])
      }, LEAD_MS + k * STEP_MS)
      later(() => setLit(null), LEAD_MS + k * STEP_MS + ON_MS)
    }
    later(() => setP('input'), showMs(n))
  }

  function end() {
    const rec: SequenceRecord = { piece: order[idx], passed: run.current.passed }
    prime()
    setRecords((rs) => [...rs, rec])
    setLast(rec)
    setP('done')
  }

  const start = () => {
    if (phaseRef.current !== 'ready') return
    run.current.passed = 0
    setLast(null)
    show(START_LEN)
  }

  const press = (pad: number) => {
    if (phaseRef.current !== 'input') return
    const r = run.current
    setLit(pad)
    later(() => setLit((cur) => (cur === pad ? null : cur)), PRESS_MS)
    const result = judge(seq, r.len, r.pos, pad)
    if (result === 'wrong') {
      playSfx('buzz')
      end()
      return
    }
    beep(pad)
    if (result === 'more') {
      r.pos += 1
      setPos(r.pos)
      return
    }
    r.passed = r.len
    if (r.len >= MAX_LEN) {
      playSfx('success')
      end()
      return
    }
    show(r.len + 1)
  }

  const next = () => {
    if (phaseRef.current !== 'done') return
    if (idx + 1 >= order.length) {
      finish(records)
      return
    }
    setIdx(idx + 1)
    setLast(null)
    setLen(START_LEN)
    setP('ready')
  }

  if (ranked) {
    return (
      <GameFrame rule={RULE} overlay={overlay}>
        <RankList rows={ranked.map((r) => ({ piece: r.piece, text: recordText(r) }))} />
      </GameFrame>
    )
  }

  const status =
    phase === 'ready'
      ? `${START_LEN}개부터 하나씩 길어짐`
      : phase === 'show'
        ? `순서 보기 (${len}개)`
        : phase === 'input'
          ? `따라 누르기 ${pos} / ${len}`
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
      <div className={'rg-note' + (phase === 'input' ? ' sequence-go' : '')} data-testid="sequence-status">
        {status}
      </div>
      <div className={'sequence-pads' + (phase === 'input' ? ' sequence-live' : '')}>
        {Array.from({ length: PADS }, (_, i) => (
          <button
            key={i}
            type="button"
            data-testid={`sequence-pad-${i}`}
            aria-label={`칸 ${i + 1}`}
            className={'sequence-pad' + (lit === i ? ' sequence-lit' : '')}
            style={{ background: PAD_COLORS[i] }}
            {...tap(() => press(i))}
          />
        ))}
      </div>
    </GameFrame>
  )
}
