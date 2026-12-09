import { useEffect, useRef, useState } from 'react'
import type { GameProps } from '../types'
import { pieceLabel } from '../../domain/pieces'
import { defaultRng } from '../../domain/rng'
import type { Rng } from '../../domain/rng'
import { playSfx } from '../../platform/sound'
import { GameFrame } from '../shared/GameFrame'
import { useLoseFinish } from '../shared/useLoseFinish'
import { applyFlip, currentPlayer, flipCoin, initCoin } from './logic'
import type { CoinState, Face } from './logic'
import './coin.css'

/** 동전이 뒤집히는 시간 */
export const FLIP_MS = 600
/** 마지막 던지기: 동전 면을 먼저 이만큼 보여 준 뒤 벌칙 알림을 띄운다 */
export const REVEAL_MS = 800
const RULE = '뒷면이면 남기. 끝까지 남으면 벌칙'
const FACE_NAME: Record<Face, string> = { front: '앞면', back: '뒷면' }
const FACE_MARK: Record<Face, string> = { front: '앞', back: '뒤' }

export function CoinGame({ order, onFinish, rng = defaultRng }: GameProps & { rng?: Rng }) {
  const [state, setState] = useState<CoinState>(() => initCoin(order.length))
  const [flipping, setFlipping] = useState(false)
  const [shown, setShown] = useState<{ player: number; face: Face } | null>(null)
  // 바퀴가 끝났는데 아무도 빠지지 않았는지(모두 같은 면)
  const [nobodyOut, setNobodyOut] = useState(false)
  const stateRef = useRef(state)
  const busy = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const { overlay, lose, done } = useLoseFinish(onFinish)

  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current)
    },
    [],
  )

  const flip = () => {
    if (busy.current || stateRef.current.loser !== null) return
    busy.current = true
    // 결과는 누르는 순간 정해지고, 뒤집히는 동안에는 보여 주지 않는다
    const face = flipCoin(rng)
    const player = currentPlayer(stateRef.current)
    playSfx('cardFlip')
    setFlipping(true)
    timer.current = setTimeout(() => {
      timer.current = null
      busy.current = false
      const prev = stateRef.current
      const next = applyFlip(prev, face, rng)
      stateRef.current = next
      setNobodyOut(next.roundEnd !== null && next.alive.length === prev.alive.length)
      playSfx('stopClick')
      setState(next)
      setShown({ player, face })
      setFlipping(false)
      if (next.loser !== null) {
        const loser = order[next.loser]
        timer.current = setTimeout(() => {
          timer.current = null
          lose(loser, '끝까지 남음')
        }, REVEAL_MS)
      }
    }, FLIP_MS)
  }

  const turn = order[state.loser ?? currentPlayer(state)]
  let note = '버튼을 눌러 동전 던지기'
  if (flipping) note = ' '
  else if (state.loser !== null && shown) note = `${pieceLabel(order[shown.player])} ${FACE_NAME[shown.face]}`
  else if (state.roundEnd === 'again') note = '모두 앞면, 그대로 다시 던지기'
  else if (state.roundEnd === 'narrow' && nobodyOut) note = '모두 뒷면, 그대로 다시 던지기'
  else if (state.roundEnd === 'narrow') note = `뒷면 ${state.alive.length}명만 남아 다시 던지기`
  else if (shown) note = `${pieceLabel(order[shown.player])} ${FACE_NAME[shown.face]}`

  return (
    <GameFrame
      rule={RULE}
      turn={turn}
      overlay={overlay}
      footer={
        <button type="button" className="rg-btn" disabled={flipping || done || state.loser !== null} onClick={flip}>
          던지기
        </button>
      }
    >
      <div
        className={'coin-disc' + (flipping ? ' coin-spin' : shown ? ` coin-${shown.face}` : '')}
        data-testid="coin-disc"
      >
        {flipping ? '' : shown ? FACE_MARK[shown.face] : '?'}
      </div>
      <div className="rg-note" role="status">
        {note}
      </div>
      <ul className="coin-chips" aria-label="남은 사람">
        {order.map((p, i) => {
          const alive = state.alive.includes(i)
          const face = alive ? state.faces[i] : undefined
          return (
            <li
              key={p.id}
              className={'coin-chip' + (alive ? '' : ' coin-out')}
              aria-label={`${pieceLabel(p)} ${alive ? (face ? FACE_NAME[face] : '남음') : '빠짐'}`}
            >
              <span className="coin-chip-dot" style={{ background: p.color }} aria-hidden="true">
                {p.emoji}
              </span>
              <span className="coin-chip-face" aria-hidden="true">
                {face ? FACE_MARK[face] : alive ? '·' : '빠짐'}
              </span>
            </li>
          )
        })}
      </ul>
    </GameFrame>
  )
}
