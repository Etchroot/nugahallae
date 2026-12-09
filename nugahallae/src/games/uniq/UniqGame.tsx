import { useEffect, useRef, useState } from 'react'
import type { GameProps } from '../types'
import { playSfx } from '../../platform/sound'
import { GameFrame } from '../shared/GameFrame'
import { PassGate } from '../shared/PassGate'
import { useLoseFinish } from '../shared/useLoseFinish'
import { useScreenGuard } from '../shared/useScreenGuard'
import { NUMBERS, RETRY_MS, REVEAL_MS, judgeUniq } from './logic'
import './uniq.css'

const RULE = '혼자 고른 가장 작은 수가 벌칙'

type Phase = 'gate' | 'pick' | 'reveal'

export function UniqGame({ order, onFinish, now = () => performance.now() }: GameProps & { now?: () => number }) {
  const n = order.length
  const [phase, setPhase] = useState<Phase>('gate')
  const [turn, setTurn] = useState(0)
  const [picks, setPicks] = useState<number[]>([])
  const [again, setAgain] = useState(false)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const { overlay, lose, done } = useLoseFinish(onFinish)
  const { guard } = useScreenGuard(now)

  useEffect(() => {
    const list = timers.current
    return () => list.forEach(clearTimeout)
  }, [])

  const choose = (num: number) => {
    if (phase !== 'pick') return
    const next = [...picks, num]
    setPicks(next)
    if (next.length < n) {
      playSfx('tapSoft')
      setTurn(turn + 1)
      setPhase('gate')
      return
    }
    playSfx('cardFlip')
    setPhase('reveal')
    const { loser } = judgeUniq(next)
    if (loser !== null) {
      timers.current.push(setTimeout(() => lose(order[loser], `혼자 고른 가장 작은 수 ${next[loser]}`), REVEAL_MS))
    } else {
      timers.current.push(
        setTimeout(() => {
          setPicks([])
          setTurn(0)
          setAgain(true)
          setPhase('gate')
        }, RETRY_MS),
      )
    }
  }

  if (phase === 'gate') {
    return (
      <GameFrame rule={RULE}>
        <PassGate
          piece={order[turn]}
          onReady={guard(() => setPhase('pick'))}
          note={again && turn === 0 ? '모두 겹침. 다시 선택' : undefined}
        />
      </GameFrame>
    )
  }

  if (phase === 'pick') {
    return (
      <GameFrame rule={RULE} turn={order[turn]} turnSuffix="몰래 선택">
        <div className="uniq-nums">
          {NUMBERS.map((num) => (
            <button key={num} type="button" className="uniq-num" onClick={guard(() => choose(num))}>
              {num}
            </button>
          ))}
        </div>
        <p className="rg-note">고르면 바로 다음 사람에게</p>
      </GameFrame>
    )
  }

  const result = judgeUniq(picks)
  return (
    <GameFrame rule={RULE} guide="모두 선택 완료">
      <ul className="uniq-table" data-testid="uniq-table">
        {order.map((piece, i) => (
          <li
            key={piece.id}
            className={
              'uniq-cell' + (result.alone[i] ? '' : ' uniq-dup') + (done && result.loser === i ? ' uniq-lose' : '')
            }
          >
            <span className="uniq-chip" style={{ background: piece.color }} aria-hidden="true">
              {piece.emoji}
            </span>
            <span className="uniq-name">
              {piece.colorName} {piece.animalName}
            </span>
            <b className="uniq-val">{picks[i]}</b>
          </li>
        ))}
      </ul>
      {/* 알림은 표를 가리지 않게 표 아래에 둔다 */}
      {overlay ? (
        <p className="uniq-result" role="status">
          {overlay}
        </p>
      ) : (
        <p className="rg-note uniq-note">{result.loser === null ? '모두 겹침. 다시 선택' : '겹친 수는 통과'}</p>
      )}
    </GameFrame>
  )
}
