import { useEffect, useRef, useState } from 'react'
import type { GameProps } from '../types'
import { defaultRng } from '../../domain/rng'
import type { Rng } from '../../domain/rng'
import { playSfx } from '../../platform/sound'
import { GameFrame } from '../shared/GameFrame'
import { NextButton } from '../shared/NextButton'
import { RankList } from '../shared/RankList'
import { useScreenGuard } from '../shared/useScreenGuard'
import { useRecordFinish } from '../shared/useRecordFinish'
import {
  DOT_R,
  FIELD,
  GAP_MS,
  ROUNDS,
  SHOW_MS,
  START_GUESS,
  clampGuess,
  makeRecord,
  makeRounds,
  recordText,
  whyText,
} from './logic'
import type { DotsRecord } from './logic'
import './dots.css'

const RULE = '점 개수 맞히기. 가장 많이 틀리면 벌칙'

type Phase = 'ready' | 'show' | 'guess' | 'gap' | 'done'

const STEPS = [
  { d: -5, text: '−5', label: '5 줄이기' },
  { d: -1, text: '−', label: '1 줄이기' },
  { d: 1, text: '+', label: '1 늘리기' },
  { d: 5, text: '+5', label: '5 늘리기' },
]

export function DotsGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  // 문제는 사람마다 새로 낸다(개수 구간 구성은 같음). 다시 하기에서는 같은 문제를 쓴다
  const [rounds, setRounds] = useState(() => makeRounds(rng))
  const [idx, setIdx] = useState(0)
  const [phase, setPhase] = useState<Phase>('ready')
  const [round, setRound] = useState(0)
  const [guess, setGuess] = useState(START_GUESS)
  const [guesses, setGuesses] = useState<number[]>([])
  const [records, setRecords] = useState<DotsRecord[]>([])
  const [retry, setRetry] = useState(false)
  const phaseRef = useRef<Phase>('ready')
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const { guard } = useScreenGuard(now)

  const { ranked, overlay, finish } = useRecordFinish<DotsRecord>({
    onFinish,
    rng,
    score: (r) => r.total,
    worse: 'higher',
    why: whyText,
  })

  const setP = (p: Phase) => {
    phaseRef.current = p
    setPhase(p)
  }
  const clearTimer = () => {
    if (timer.current !== null) clearTimeout(timer.current)
    timer.current = null
  }
  useEffect(() => clearTimer, [])

  // 점이 보이는 동안 화면이 가려지면 그 문제는 같은 사람이 다시 본다
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState !== 'hidden' || phaseRef.current !== 'show') return
      clearTimer()
      setRetry(true)
      setP('ready')
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  const show = () => {
    clearTimer()
    playSfx('pop')
    setRetry(false)
    setGuess(START_GUESS)
    setP('show')
    timer.current = setTimeout(() => {
      timer.current = null
      setP('guess')
    }, SHOW_MS)
  }

  const start = () => {
    if (phaseRef.current !== 'ready') return
    show()
  }

  const confirm = () => {
    if (phaseRef.current !== 'guess') return
    const nextGuesses = [...guesses, guess]
    setGuesses(nextGuesses)
    playSfx('stopClick')
    if (nextGuesses.length >= ROUNDS) {
      setRecords((rs) => [...rs, makeRecord(order[idx], nextGuesses, rounds)])
      setP('done')
      return
    }
    setRound(round + 1)
    setP('gap')
    timer.current = setTimeout(show, GAP_MS)
  }

  const next = () => {
    if (phaseRef.current !== 'done') return
    if (idx + 1 >= order.length) {
      finish(records)
      return
    }
    setIdx(idx + 1)
    setRounds(makeRounds(rng))
    setRound(0)
    setGuesses([])
    setGuess(START_GUESS)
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
  const label = `${Math.min(round, ROUNDS - 1) + 1}번째 문제`

  return (
    <GameFrame
      rule={RULE}
      turn={piece}
      footer={
        phase === 'ready' ? (
          <button key="start" type="button" className="rg-btn" onClick={guard(start)}>
            시작
          </button>
        ) : phase === 'guess' ? (
          <button key="confirm" type="button" className="rg-btn" onClick={guard(confirm)}>
            확정
          </button>
        ) : phase === 'done' ? (
          <NextButton key="next" last={isLast} onNext={guard(next)} />
        ) : null
      }
    >
      {phase === 'guess' ? (
        <>
          <div className="rg-note">{label} · 점 개수 선택</div>
          <div className="rg-big" data-testid="dots-guess">
            {guess}개
          </div>
          <div className="dots-step">
            {STEPS.map((s) => (
              <button
                key={s.d}
                type="button"
                className="dots-step-btn"
                aria-label={s.label}
                onClick={() => {
                  playSfx('tick')
                  setGuess((g) => clampGuess(g + s.d))
                }}
              >
                {s.text}
              </button>
            ))}
          </div>
        </>
      ) : phase === 'done' ? (
        <>
          <div className="rg-big">{guesses.join(' · ')}</div>
          <div className="rg-note">세 문제 완료. 오차는 마지막에 공개</div>
        </>
      ) : (
        <>
          <div className="rg-note">
            {phase === 'show'
              ? label
              : phase === 'gap'
                ? '확정. 곧 다음 문제'
                : retry
                  ? '다시 하기'
                  : '점은 아주 잠깐만 표시'}
          </div>
          <svg
            className="dots-field"
            data-testid="dots-field"
            viewBox={`0 0 ${FIELD} ${FIELD}`}
            role="img"
            aria-label="점이 흩어져 나오는 판"
          >
            {phase === 'show' &&
              rounds[round].dots.map((d, i) => (
                <circle key={i} className="dots-dot" data-testid="dots-dot" cx={d.x} cy={d.y} r={DOT_R} />
              ))}
          </svg>
        </>
      )}
    </GameFrame>
  )
}
