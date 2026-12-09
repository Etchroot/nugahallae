import { useRef, useState } from 'react'
import type { GameProps } from '../types'
import { playSfx } from '../../platform/sound'
import { GameFrame } from '../shared/GameFrame'
import { useLoseFinish } from '../shared/useLoseFinish'
import { HOT, colOf, eat, initChomp, remaining, rowOf } from './logic'
import type { ChompState } from './logic'
import './chomp.css'

const RULE = '매운 조각을 먹으면 벌칙'

export function ChompGame({ order, onFinish }: GameProps) {
  const [state, setState] = useState<ChompState>(initChomp)
  const stateRef = useRef(state)
  const { overlay, lose, done } = useLoseFinish(onFinish)

  const pick = (i: number) => {
    const prev = stateRef.current
    const next = eat(prev, i, order.length)
    if (next === prev) return
    stateRef.current = next
    setState(next)
    if (next.loser !== null) lose(order[next.loser], '매운 조각을 먹음')
    else playSfx('pop')
  }

  // 매운 조각을 먹은 뒤에도 안내가 되돌아가지 않게 한다
  const onlyHot = state.loser !== null || (remaining(state) === 1 && state.alive[HOT])

  return (
    <GameFrame
      rule={RULE}
      turn={order[state.loser ?? state.turn]}
      overlay={overlay}
      footer={
        <p className="rg-note">
          {onlyHot ? '매운 조각만 남음' : '고른 칸의 오른쪽·아래쪽도 사라짐'}
        </p>
      }
    >
      <div className="chomp-board">
        {state.alive.map((alive, i) => (
          <button
            key={i}
            type="button"
            data-testid={`cell-${i}`}
            className={'chomp-cell' + (i === HOT ? ' chomp-hot' : '') + (alive ? '' : ' chomp-gone')}
            aria-label={i === HOT ? '매운 조각' : `초콜릿 ${rowOf(i) + 1}행 ${colOf(i) + 1}열`}
            aria-hidden={alive ? undefined : true}
            disabled={!alive || done}
            onClick={() => pick(i)}
          >
            {i === HOT ? (
              <span className="chomp-pepper" aria-hidden="true">
                🌶️
              </span>
            ) : null}
          </button>
        ))}
      </div>
    </GameFrame>
  )
}
