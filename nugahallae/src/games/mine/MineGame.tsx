import { useEffect, useRef, useState } from 'react'
import type { GameProps } from '../types'
import { pieceLabel } from '../../domain/pieces'
import { defaultRng } from '../../domain/rng'
import type { Rng } from '../../domain/rng'
import { haptic } from '../../platform/sdk'
import { playSfx } from '../../platform/sound'
import { GameFrame } from '../shared/GameFrame'
import { setResultReason } from '../shared/resultDetail'
import { CELLS, MINES, SIZE, currentTurn, initMine, neighborCount, openCell } from './logic'
import type { MineState } from './logic'
import './mine.css'

const RULE = '숫자는 주변 지뢰 수. 밟으면 벌칙'
const WHY = '지뢰 밟음'
/** 지뢰를 밟은 뒤 결과 화면까지: 드러난 지뢰 세 개의 자리를 볼 만큼 둔다 */
export const MINE_END_MS = 1500

export function MineGame({ order, onFinish, rng = defaultRng }: GameProps & { rng?: Rng }) {
  const [state, setState] = useState<MineState>(() => initMine(rng))
  const stateRef = useRef(state)
  const [loser, setLoser] = useState<number | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const onFinishRef = useRef(onFinish)
  onFinishRef.current = onFinish

  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current)
    },
    [],
  )

  const press = (i: number) => {
    const prev = stateRef.current
    const next = openCell(prev, i)
    if (next === prev) return
    stateRef.current = next
    setState(next)
    if (next.hit === null) {
      playSfx('tapSoft')
      return
    }
    // 알림 카드는 판을 가리므로 띄우지 않고, 판 아래 문구로 알린다
    const who = currentTurn(prev, order.length)
    void haptic('error')
    playSfx('boom')
    setResultReason(WHY)
    setLoser(who)
    timer.current = setTimeout(() => onFinishRef.current(order[who]), MINE_END_MS)
  }

  const over = state.hit !== null
  const left = CELLS - MINES - state.moves

  return (
    <GameFrame rule={RULE} turn={order[loser ?? currentTurn(state, order.length)]}>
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
      <div className={'rg-note' + (loser !== null ? ' mine-lost' : '')} role="status">
        {loser !== null ? `${pieceLabel(order[loser])} ${WHY}` : `안전한 칸 ${left}개 남음`}
      </div>
    </GameFrame>
  )
}
