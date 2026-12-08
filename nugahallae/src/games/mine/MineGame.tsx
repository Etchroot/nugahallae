import { useRef, useState } from 'react'
import type { GameProps } from '../types'
import { defaultRng } from '../../domain/rng'
import type { Rng } from '../../domain/rng'
import { playSfx } from '../../platform/sound'
import { GameFrame } from '../shared/GameFrame'
import { useLoseFinish } from '../shared/useLoseFinish'
import { CELLS, MINES, SIZE, currentTurn, initMine, neighborCount, openCell } from './logic'
import type { MineState } from './logic'
import './mine.css'

const RULE = '숫자는 주변 지뢰 수. 밟으면 벌칙'

export function MineGame({ order, onFinish, rng = defaultRng }: GameProps & { rng?: Rng }) {
  const [state, setState] = useState<MineState>(() => initMine(rng))
  const stateRef = useRef(state)
  const { overlay, lose } = useLoseFinish(onFinish)

  const press = (i: number) => {
    const prev = stateRef.current
    const next = openCell(prev, i)
    if (next === prev) return
    stateRef.current = next
    setState(next)
    if (next.hit !== null) lose(order[currentTurn(prev, order.length)], '지뢰 밟음', 'boom')
    else playSfx('tapSoft')
  }

  const over = state.hit !== null
  const left = CELLS - MINES - state.moves

  return (
    <GameFrame rule={RULE} turn={order[currentTurn(state, order.length)]} overlay={overlay}>
      <div className="mine-grid">
        {state.field.map((mine, i) => {
          const where = `${Math.floor(i / SIZE) + 1}줄 ${(i % SIZE) + 1}번째 칸`
          if (mine && over) {
            return (
              <div
                key={i}
                className={'mine-cell mine-boom' + (i === state.hit ? ' mine-hit' : '')}
                role="img"
                aria-label={`${where} 지뢰`}
              >
                💥
              </div>
            )
          }
          if (state.open[i]) {
            const n = neighborCount(state.field, i)
            return (
              <div key={i} className={`mine-cell mine-open mine-n${Math.min(n, 3)}`} aria-label={`${where} 주변 지뢰 ${n}개`}>
                {n > 0 ? n : ''}
              </div>
            )
          }
          return (
            <button
              key={i}
              type="button"
              className="mine-cell mine-closed"
              aria-label={where}
              disabled={over}
              onClick={() => press(i)}
            />
          )
        })}
      </div>
      <div className="rg-note">{over ? ' ' : `안전한 칸 ${left}개 남음`}</div>
    </GameFrame>
  )
}
