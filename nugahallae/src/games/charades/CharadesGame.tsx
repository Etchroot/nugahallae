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
import { ROUND_MS, SWAP_LOCK_MS, WORDS, recordText, shuffle, whyText, wordAt } from './logic'
import type { CharadesRecord } from './logic'
import './charades.css'

const TICK_MS = 50
const RULE = '몸짓으로만 설명. 적게 맞히면 벌칙'

type Phase = 'ready' | 'play' | 'result'

export function CharadesGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  // 한 목록을 섞어 모든 사람이 이어서 쓴다(사람마다 제시어가 겹치지 않게)
  const [deck] = useState(() => shuffle(WORDS, rng))
  const [idx, setIdx] = useState(0)
  const [phase, setPhase] = useState<Phase>('ready')
  const [cursor, setCursor] = useState(0)
  const [score, setScore] = useState(0)
  const [left, setLeft] = useState(1)
  const phaseRef = useRef<Phase>('ready')
  const idxRef = useRef(0)
  const cursorRef = useRef(0)
  const scoreRef = useRef(0)
  const records = useRef<CharadesRecord[]>([])
  const t0 = useRef(0)
  const lockUntil = useRef(0)
  const interval = useRef<ReturnType<typeof setInterval> | null>(null)
  const { guard, prime } = useScreenGuard(now)

  const { ranked, overlay, finish } = useRecordFinish<CharadesRecord>({
    onFinish,
    rng,
    score: (r) => r.score,
    worse: 'lower',
    why: whyText,
  })

  const stop = () => {
    if (interval.current !== null) clearInterval(interval.current)
    interval.current = null
  }
  useEffect(
    () => () => {
      if (interval.current !== null) clearInterval(interval.current)
    },
    [],
  )

  const setP = (p: Phase) => {
    phaseRef.current = p
    setPhase(p)
  }

  const tick = () => {
    if (phaseRef.current !== 'play') return
    const elapsed = now() - t0.current
    if (elapsed >= ROUND_MS) {
      stop()
      setLeft(0)
      records.current = [...records.current, { piece: order[idxRef.current], score: scoreRef.current }]
      // 정답을 누르던 손가락이 곧바로 다음 버튼을 누르지 않게 한다
      prime()
      playSfx('chime')
      setP('result')
      return
    }
    setLeft(1 - elapsed / ROUND_MS)
  }
  const tickRef = useRef(tick)
  tickRef.current = tick

  const nextWord = () => {
    cursorRef.current += 1
    setCursor(cursorRef.current)
    lockUntil.current = now() + SWAP_LOCK_MS
  }

  const begin = () => {
    if (phaseRef.current !== 'ready') return
    scoreRef.current = 0
    setScore(0)
    t0.current = now()
    lockUntil.current = t0.current + SWAP_LOCK_MS
    setLeft(1)
    playSfx('goBeep')
    setP('play')
    interval.current = setInterval(() => tickRef.current(), TICK_MS)
  }

  const answer = (correct: boolean) => {
    tick()
    if (phaseRef.current !== 'play' || now() < lockUntil.current) return
    if (correct) {
      scoreRef.current += 1
      setScore(scoreRef.current)
      playSfx('success')
    } else {
      playSfx('whoosh')
    }
    nextWord()
  }

  const next = () => {
    if (phaseRef.current !== 'result') return
    // 다음 사람은 새 제시어부터 시작한다
    nextWord()
    if (idxRef.current + 1 >= order.length) {
      finish(records.current)
      return
    }
    idxRef.current += 1
    setIdx(idxRef.current)
    setLeft(1)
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
  const isLast = idx + 1 >= order.length

  return (
    <GameFrame
      rule={RULE}
      turn={piece}
      footer={
        phase === 'ready' ? (
          <button type="button" className="rg-btn" onClick={guard(begin)}>
            시작
          </button>
        ) : phase === 'play' ? (
          <div className="charades-actions">
            <button type="button" className="rg-btn" onClick={() => answer(true)}>
              정답
            </button>
            <button type="button" className="rg-btn rg-sub" onClick={() => answer(false)}>
              넘기기
            </button>
          </div>
        ) : (
          <NextButton last={isLast} onNext={guard(next)} />
        )
      }
    >
      {phase === 'ready' && (
        <>
          <p className="rg-note">차례인 사람만 화면 보기</p>
          <p className="rg-note">시작 시 제시어 표시</p>
        </>
      )}
      {phase === 'play' && (
        <>
          <div className="charades-bar" aria-hidden="true">
            <div
              className={'charades-fill' + (left < 0.2 ? ' charades-low' : '')}
              style={{ width: `${Math.max(0, left) * 100}%` }}
            />
          </div>
          <div className="rg-card">
            <span className="charades-word" data-testid="charades-word">
              {wordAt(deck, cursor)}
            </span>
          </div>
          <p className="rg-note">맞힌 수 {score}개</p>
        </>
      )}
      {phase === 'result' && (
        <>
          <p className="rg-note">시간 종료</p>
          <div className="rg-big" data-testid="charades-score">
            {score}개 맞힘
          </div>
        </>
      )}
    </GameFrame>
  )
}
