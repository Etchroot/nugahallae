import { useRef, useState } from 'react'
import type { GameProps } from '../types'
import { defaultRng } from '../../domain/rng'
import type { Rng } from '../../domain/rng'
import { haptic } from '../../platform/sdk'
import { playSfx } from '../../platform/sound'
import { currentPlayer, drawStraw, initStraws } from './logic'
import type { StrawsState } from './logic'
import { TurnLabel } from '../shared/TurnLabel'
import { useLoseFinish } from '../shared/useLoseFinish'
import { useScreenGuard } from '../shared/useScreenGuard'
import '../shared/record.css'
import './straws.css'

export function StrawsGame({
  order,
  onFinish,
  rng = defaultRng,
}: GameProps & { rng?: Rng }) {
  const [state, setState] = useState<StrawsState>(() => initStraws(order.length, rng))
  const stateRef = useRef(state)
  // 알림·진동·효과음·결과 화면에 넘길 이유까지 공용 마무리에 맡긴다
  const { overlay, lose } = useLoseFinish(onFinish)
  const { guard } = useScreenGuard()

  const pull = (i: number) => {
    const prev = stateRef.current
    const next = drawStraw(prev, i, order)
    if (next === prev) return
    stateRef.current = next
    setState(next)
    // 뽑는 소리는 어느 막대든 같고, 결과음은 공개와 같은 순간에
    playSfx('whoosh', { pitch: 1.4 })
    if (next.phase === 'lost' && next.loser) {
      lose(next.loser, '짧은 막대')
    } else {
      void haptic('tap')
      playSfx('success', { gain: 0.7 })
    }
  }

  const count = state.lengths.length
  const over = state.phase === 'lost'
  return (
    <div className="st-root">
      <div className="st-bar">{'짧은 막대는 하나\n뽑으면 벌칙'}</div>
      <TurnLabel piece={currentPlayer(state, order)} />
      <div className="st-stage">
        <div className="st-grid" style={{ ['--st-cols' as string]: Math.min(count, 5) }}>
          {state.drawn.map((isDrawn, i) => {
            // 길이는 뽑힌 막대에서만 읽는다. 뽑기 전 마크업은 모든 막대가 같다.
            const len = isDrawn ? state.lengths[i] : null
            const isShort = isDrawn && i === state.short
            return (
              <button
                key={i}
                type="button"
                aria-label={`막대 ${i + 1}`}
                className={'st-cell' + (isDrawn ? ' st-out' : '') + (isShort ? ' st-short' : '')}
                disabled={isDrawn || over}
                onClick={guard(() => pull(i))}
              >
                <svg className="st-svg" viewBox="0 0 40 120" aria-hidden="true">
                  {len === null ? (
                    <rect x="14" y="64" width="12" height="32" rx="3" className="st-straw" />
                  ) : (
                    <rect
                      x="14"
                      y={96 - len}
                      width="12"
                      height={len}
                      rx="3"
                      className={'st-straw st-rise' + (isShort ? ' st-straw-short' : '')}
                    />
                  )}
                  <path d="M6 70 L34 70 L31 116 L9 116 Z" className="st-cup" />
                </svg>
                {isDrawn && !isShort && <span className="st-pass">통과</span>}
              </button>
            )
          })}
        </div>
        {overlay && (
          <div className="st-overlay" role="status">
            {overlay}
          </div>
        )}
      </div>
      <p className="st-hint">{over ? '' : '막대 하나 눌러 뽑기'}</p>
    </div>
  )
}
