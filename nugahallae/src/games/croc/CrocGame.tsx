import { useRef, useState } from 'react'
import type { GameProps } from '../types'
import { defaultRng } from '../../domain/rng'
import type { Rng } from '../../domain/rng'
import { playSfx } from '../../platform/sound'
import { TEETH, currentPlayer, initCroc, pressTooth } from './logic'
import type { CrocState } from './logic'
import { TurnLabel } from '../shared/TurnLabel'
import { useLoseFinish } from '../shared/useLoseFinish'
import '../shared/record.css'
import './croc.css'

export function CrocGame({
  order,
  onFinish,
  rng = defaultRng,
}: GameProps & { rng?: Rng }) {
  const [state, setState] = useState<CrocState>(() => initCroc(rng))
  const stateRef = useRef(state)
  // 이유는 결과 화면에도 그대로 나온다
  const { overlay, lose } = useLoseFinish(onFinish)

  const press = (i: number) => {
    const prev = stateRef.current
    const next = pressTooth(prev, i, order)
    if (next === prev) return
    stateRef.current = next
    setState(next)
    // 안전한 이빨은 어느 것이든 똑같은 소리(함정까지의 거리 같은 힌트를 주지 않는다)
    if (next.phase !== 'bitten') playSfx('croc.tooth')
    if (next.phase === 'bitten' && next.loser) lose(next.loser, '아픈 이빨을 누름', 'croc.chomp')
  }

  const bitten = state.phase === 'bitten'
  const half = TEETH / 2
  const tooth = (i: number) => (
    <button
      key={i}
      type="button"
      aria-label={`이빨 ${i + 1}`}
      className={
        'cr-tooth' +
        (state.pressed[i] ? (bitten && i === state.trap ? ' cr-bad' : ' cr-down') : '')
      }
      disabled={state.pressed[i] || bitten}
      onClick={() => press(i)}
    />
  )

  return (
    <div className="cr-root">
      <div className="cr-bar">{'아픈 이빨은 딱 하나\n물리면 벌칙'}</div>
      <TurnLabel piece={currentPlayer(state, order)} />
      <div className="cr-stage">
        <div className={bitten ? 'cr-croc cr-bite' : 'cr-croc'}>
          <div className="cr-jaw cr-top">
            <div className="cr-eyes" aria-hidden="true">👀</div>
            <div className="cr-teeth">{Array.from({ length: half }, (_, i) => tooth(i))}</div>
          </div>
          <div className="cr-mouth" aria-hidden="true" />
          <div className="cr-jaw cr-bottom">
            <div className="cr-teeth">{Array.from({ length: half }, (_, i) => tooth(half + i))}</div>
          </div>
        </div>
        {overlay && (
          <div className="cr-overlay" role="status">
            {overlay}
          </div>
        )}
      </div>
      <p className="cr-hint">이빨 하나씩 누르기</p>
    </div>
  )
}
