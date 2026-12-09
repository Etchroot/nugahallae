import { useEffect, useRef, useState } from 'react'
import type { GameProps } from '../types'
import { defaultRng } from '../../domain/rng'
import type { Rng } from '../../domain/rng'
import { playSfx } from '../../platform/sound'
import { GameFrame } from '../shared/GameFrame'
import { PassGate } from '../shared/PassGate'
import { useLoseFinish } from '../shared/useLoseFinish'
import { useScreenGuard } from '../shared/useScreenGuard'
import { QUESTIONS, REVEAL_MS, drawQuestion, finalLoser, resolveRound, trapCard } from './logic'
import type { RoundResult, Side } from './logic'
import './minority.css'

const RULE = '적은 쪽에 혼자 남으면 벌칙'

type Phase = 'gate' | 'pick' | 'reveal' | 'final'

function resultNote(r: RoundResult): string {
  if (r.kind === 'again') return r.reason === 'even' ? '같은 수, 다시 선택' : '모두 같은 쪽, 다시 선택'
  if (r.kind === 'lose') return '적은 쪽 한 명'
  return `적은 쪽 ${r.alive.length}명 다음 판\n많은 쪽 통과`
}

export function MinorityGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  const [phase, setPhase] = useState<Phase>('gate')
  const [alive, setAlive] = useState<number[]>(() => order.map((_, i) => i))
  const [turn, setTurn] = useState(0)
  const [picks, setPicks] = useState<Side[]>([])
  const [asked, setAsked] = useState<number[]>(() => [drawQuestion(rng, [])])
  const [trap, setTrap] = useState<Side>(0)
  const [flipped, setFlipped] = useState<Side | null>(null)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const { overlay, lose, done } = useLoseFinish(onFinish)
  const { guard } = useScreenGuard(now)

  useEffect(() => {
    const list = timers.current
    return () => list.forEach(clearTimeout)
  }, [])

  const pair = QUESTIONS[asked[asked.length - 1]]
  const picker = order[alive[turn]]

  const choose = (side: Side) => {
    if (phase !== 'pick') return
    const next = [...picks, side]
    setPicks(next)
    if (next.length < alive.length) {
      playSfx('tapSoft')
      setTurn(turn + 1)
      setPhase('gate')
      return
    }
    playSfx('cardFlip')
    setPhase('reveal')
    const r = resolveRound(alive, next)
    if (r.kind === 'lose') {
      timers.current.push(setTimeout(() => lose(order[r.loser], '혼자 적은 쪽'), REVEAL_MS))
    }
  }

  const proceed = () => {
    if (phase !== 'reveal') return
    const r = resolveRound(alive, picks)
    if (r.kind === 'lose') return
    setPicks([])
    setTurn(0)
    if (r.kind === 'narrow') {
      setAlive(r.alive)
      if (r.alive.length === 2) {
        setTrap(trapCard(rng))
        setPhase('final')
        return
      }
    }
    setAsked([...asked, drawQuestion(rng, asked)])
    setPhase('gate')
  }

  const flip = (card: Side) => {
    if (phase !== 'final' || flipped !== null) return
    setFlipped(card)
    playSfx('cardFlip')
    const hit = card === trap
    lose(order[finalLoser(alive[0], alive[1], card, trap)], hit ? '벌칙 카드 선택' : '남은 벌칙 카드 받음')
  }

  if (phase === 'gate') {
    return (
      <GameFrame rule={RULE}>
        <PassGate
          piece={picker}
          onReady={guard(() => setPhase('pick'))}
          note={alive.length < order.length ? `남은 ${alive.length}명만 선택` : undefined}
        />
      </GameFrame>
    )
  }

  if (phase === 'pick') {
    return (
      <GameFrame rule={RULE} turn={picker} turnSuffix="몰래 선택">
        <div className="rg-choices">
          {([0, 1] as const).map((side) => (
            <button key={side} type="button" className="rg-choice minority-side" onClick={guard(() => choose(side))}>
              {pair[side]}
            </button>
          ))}
        </div>
        <p className="rg-note">많을 것 같은 쪽 선택</p>
      </GameFrame>
    )
  }

  if (phase === 'final') {
    return (
      <GameFrame
        rule={RULE}
        turn={order[alive[0]]}
        turnSuffix="카드 한 장 선택"
        overlay={overlay}
      >
        <div className="minority-cards">
          {([0, 1] as const).map((card) => {
            const open = flipped !== null
            const bad = card === trap
            return (
              <button
                key={card}
                type="button"
                className={'minority-card' + (open ? (bad ? ' minority-bad' : ' minority-ok') : '')}
                aria-label={open ? (bad ? '벌칙 카드' : '통과 카드') : `카드 ${card + 1}`}
                disabled={open}
                onClick={guard(() => flip(card))}
              >
                {open ? (bad ? '벌칙' : '통과') : '?'}
                {flipped === card ? <span className="minority-mine">고른 카드</span> : null}
              </button>
            )
          })}
        </div>
        <p className="rg-note minority-lines">
          {`벌칙 카드 뽑으면 벌칙\n통과 카드면 ${order[alive[1]].colorName} ${order[alive[1]].animalName} 벌칙`}
        </p>
      </GameFrame>
    )
  }

  const r = resolveRound(alive, picks)
  return (
    <GameFrame
      rule={RULE}
      guide="모두 선택 완료"
      overlay={overlay}
      footer={
        r.kind === 'lose' ? null : (
          <button type="button" className="rg-btn" onClick={guard(proceed)}>
            {r.kind === 'narrow' && r.alive.length === 2 ? '마지막 판' : '다음 판'}
          </button>
        )
      }
    >
      <div className="minority-board" data-testid="minority-board">
        {([0, 1] as const).map((side) => {
          const who = alive.filter((_, i) => picks[i] === side)
          const few = r.kind !== 'again' && r.side === side
          // 많은 쪽은 빠져나갔다: 흐리게 해서 남은 쪽(벌칙 후보)과 구분한다
          const safe = r.kind !== 'again' && r.side !== side
          return (
            <div
              key={side}
              className={'minority-col' + (few ? ' minority-few' : '') + (safe ? ' minority-safe' : '')}
              data-testid={`minority-col-${side}`}
            >
              <div className="minority-label">{pair[side]}</div>
              <div className="minority-num">
                {who.length}명{safe ? ' · 통과' : few ? ' · 남음' : ''}
              </div>
              <div className="minority-chips">
                {who.map((idx) => (
                  <span
                    key={order[idx].id}
                    className={'minority-chip' + (done && r.kind === 'lose' && r.loser === idx ? ' minority-out' : '')}
                    style={{ background: order[idx].color }}
                    title={`${order[idx].colorName} ${order[idx].animalName}`}
                  >
                    {order[idx].emoji}
                  </span>
                ))}
              </div>
            </div>
          )
        })}
      </div>
      <p className="rg-note minority-lines">{resultNote(r)}</p>
    </GameFrame>
  )
}
