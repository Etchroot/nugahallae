import { useEffect, useRef, useState } from 'react'
import type { GameProps } from '../types'
import { defaultRng } from '../../domain/rng'
import type { Rng } from '../../domain/rng'
import { playSfx } from '../../platform/sound'
import { GameFrame } from '../shared/GameFrame'
import { PassGate } from '../shared/PassGate'
import { useLoseFinish } from '../shared/useLoseFinish'
import { useScreenGuard } from '../shared/useScreenGuard'
import { QUESTIONS, REVEAL_MS, judgeImage, pickQuestion, tally } from './logic'
import type { ImageResult } from './logic'
import './image.css'

const RULE = '가장 많이 지목되면 벌칙'

type Phase = 'intro' | 'gate' | 'pick' | 'reveal'

export function ImageGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  const n = order.length
  const [phase, setPhase] = useState<Phase>('intro')
  const [q, setQ] = useState(() => pickQuestion(rng))
  const [turn, setTurn] = useState(0)
  const [votes, setVotes] = useState<number[]>([])
  const [result, setResult] = useState<ImageResult | null>(null)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const { overlay, lose, done } = useLoseFinish(onFinish)
  const { guard } = useScreenGuard(now)

  useEffect(() => {
    const list = timers.current
    return () => list.forEach(clearTimeout)
  }, [])

  const question = QUESTIONS[q]

  const choose = (target: number) => {
    if (phase !== 'pick' || target === turn) return
    const next = [...votes, target]
    setVotes(next)
    if (next.length < n) {
      playSfx('tapSoft')
      setTurn(turn + 1)
      setPhase('gate')
      return
    }
    playSfx('cardFlip')
    const r = judgeImage(tally(next, n), rng)
    setResult(r)
    setPhase('reveal')
    timers.current.push(setTimeout(() => lose(order[r.loser], '가장 많이 지목됨'), REVEAL_MS))
  }

  if (phase === 'intro') {
    return (
      <GameFrame
        rule={RULE}
        guide="질문에 어울리는 사람 고르기"
        footer={
          <button type="button" className="rg-btn" onClick={guard(() => setPhase('gate'))}>
            시작
          </button>
        }
      >
        <div className="rg-card" data-testid="image-question">
          {question}
        </div>
        <button
          type="button"
          className="rg-btn rg-sub image-swap"
          onClick={() => {
            playSfx('tapSoft')
            setQ(pickQuestion(rng, q))
          }}
        >
          다른 질문
        </button>
      </GameFrame>
    )
  }

  if (phase === 'gate') {
    return (
      <GameFrame rule={RULE}>
        <PassGate piece={order[turn]} onReady={guard(() => setPhase('pick'))} />
      </GameFrame>
    )
  }

  if (phase === 'pick') {
    return (
      <GameFrame rule={RULE} turn={order[turn]} turnSuffix="몰래 선택">
        <div className="rg-card image-q">{question}</div>
        <div className="rg-choices">
          {order.map((piece, i) =>
            i === turn ? null : (
              <button key={piece.id} type="button" className="rg-choice image-choice" onClick={guard(() => choose(i))}>
                <span aria-hidden="true">{piece.emoji}</span> {piece.colorName} {piece.animalName}
              </button>
            ),
          )}
        </div>
      </GameFrame>
    )
  }

  const counts = tally(votes, n)
  const max = Math.max(...counts)
  return (
    <GameFrame rule={RULE} overlay={overlay}>
      <div className="rg-card image-q">{question}</div>
      <ul className="image-votes" data-testid="image-votes">
        {order.map((piece, i) => (
          <li key={piece.id} className={'image-row' + (done && result?.loser === i ? ' image-lose' : '')}>
            <span className="image-chip" style={{ background: piece.color }} aria-hidden="true">
              {piece.emoji}
            </span>
            <span className="image-name">
              {piece.colorName} {piece.animalName}
            </span>
            <span className="image-track" aria-hidden="true">
              <span className="image-fill" style={{ width: `${(counts[i] / max) * 100}%`, background: piece.color }} />
            </span>
            <b className="image-count">{counts[i]}표</b>
          </li>
        ))}
      </ul>
      <p className="rg-note">{result && result.top.length > 1 ? '동점자 중 무작위' : ''}</p>
    </GameFrame>
  )
}
