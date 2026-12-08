import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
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
  LIMIT_MS, isComplete, makeRecord, matchedLength, pickSentence, recordText, scoreOf, whyText,
} from './logic'
import type { TypingRecord } from './logic'
import './typing.css'

const TICK_MS = 100
const RULE = '똑같이 따라 쓰기. 가장 느리면 벌칙'

type Phase = 'ready' | 'play' | 'done'

export function TypingGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  // 모든 사람이 같은 문장 — 판마다 한 번만 고른다
  const [sentence] = useState(() => pickSentence(rng))
  const [idx, setIdx] = useState(0)
  const [phase, setPhase] = useState<Phase>('ready')
  const [value, setValue] = useState('')
  const [elapsed, setElapsed] = useState<number | null>(null)
  const [records, setRecords] = useState<TypingRecord[]>([])
  const [lastRec, setLastRec] = useState<TypingRecord | null>(null)
  const phaseRef = useRef<Phase>('ready')
  const valueRef = useRef('')
  /** 첫 글자를 친 시각(아직이면 null) */
  const t0 = useRef<number | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const interval = useRef<ReturnType<typeof setInterval> | null>(null)
  const { guard, prime } = useScreenGuard(now)

  const { ranked, overlay, finish } = useRecordFinish<TypingRecord>({
    onFinish,
    rng,
    score: scoreOf,
    worse: 'higher',
    why: whyText,
  })

  const stopTick = () => {
    if (interval.current !== null) clearInterval(interval.current)
    interval.current = null
  }
  useEffect(() => stopTick, [])

  const setP = (p: Phase) => {
    phaseRef.current = p
    setPhase(p)
  }

  const end = (ms: number, done: boolean) => {
    if (phaseRef.current !== 'play') return
    stopTick()
    const left = done ? 0 : Math.max(1, sentence.length - matchedLength(sentence, valueRef.current))
    const rec = makeRecord(order[idx], ms, left)
    playSfx(done ? 'record' : 'buzz')
    prime()
    setElapsed(rec.ms)
    setRecords((rs) => [...rs, rec])
    setLastRec(rec)
    setP('done')
    inputRef.current?.blur()
  }

  const start = () => {
    if (phaseRef.current !== 'ready') return
    valueRef.current = ''
    t0.current = null
    setLastRec(null)
    setElapsed(null)
    playSfx('goBeep')
    // 누른 손짓 안에서 입력창에 초점을 줘야 자판이 올라온다 → 화면을 먼저 그린다
    flushSync(() => {
      setValue('')
      setP('play')
    })
    inputRef.current?.focus()
  }

  const onChange = (v: string) => {
    if (phaseRef.current !== 'play') return
    valueRef.current = v
    setValue(v)
    if (t0.current === null) {
      if (v.length === 0) return
      t0.current = now()
      setElapsed(0)
      interval.current = setInterval(() => {
        const ms = now() - (t0.current ?? 0)
        if (ms >= LIMIT_MS) end(LIMIT_MS, false)
        else setElapsed(ms)
      }, TICK_MS)
    }
    // 한글 조합 중에도 입력값이 문장과 정확히 같아지는 순간 끝난다
    if (isComplete(sentence, v)) end(now() - t0.current, true)
  }

  const next = () => {
    if (phaseRef.current !== 'done') return
    if (idx + 1 >= order.length) {
      finish(records)
      return
    }
    // 사람이 바뀌면 입력창을 비운다
    valueRef.current = ''
    t0.current = null
    setValue('')
    setElapsed(null)
    setIdx(idx + 1)
    setLastRec(null)
    setP('ready')
  }

  if (ranked) {
    return (
      <GameFrame rule={RULE} overlay={overlay}>
        <RankList rows={ranked.map((r) => ({ piece: r.piece, text: recordText(r) }))} />
      </GameFrame>
    )
  }

  const piece: Piece = order[Math.min(idx, order.length - 1)]
  const isLast = idx + 1 >= order.length
  const ok = matchedLength(sentence, value)
  const off = phase === 'play' && ok < value.length && value.length >= sentence.length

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
      {phase === 'ready' ? (
        <div className="rg-note" data-testid="typing-status">
          시작 누르면 문장 표시
        </div>
      ) : (
        <div className="typing-box">
          <div className="rg-card typing-target" data-testid="typing-target" aria-label={sentence}>
            {Array.from(sentence, (ch, i) => (
              <span key={i} aria-hidden="true" className={'typing-ch' + (i < ok ? ' typing-ok' : '')}>
                {ch}
              </span>
            ))}
          </div>
          <input
            ref={inputRef}
            className={'typing-input' + (off ? ' typing-off' : '')}
            data-testid="typing-input"
            type="text"
            inputMode="text"
            enterKeyHint="done"
            aria-label="따라 쓰기"
            placeholder="여기에 따라 쓰기"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            value={value}
            readOnly={phase !== 'play'}
            onChange={(e) => onChange(e.target.value)}
            onPaste={(e) => e.preventDefault()}
            onDrop={(e) => e.preventDefault()}
          />
          <div className="rg-note" data-testid="typing-status">
            {phase === 'done' && lastRec
              ? recordText(lastRec)
              : elapsed === null
                ? '첫 글자부터 시간 시작'
                : `${(elapsed / 1000).toFixed(1)}초`}
          </div>
        </div>
      )}
    </GameFrame>
  )
}
