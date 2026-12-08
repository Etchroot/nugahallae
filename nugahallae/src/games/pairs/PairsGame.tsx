import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import type { GameProps } from '../types'
import { pieceLabel } from '../../domain/pieces'
import { defaultRng } from '../../domain/rng'
import type { Rng } from '../../domain/rng'
import { playSfx } from '../../platform/sound'
import { GameFrame } from '../shared/GameFrame'
import { settleWorst } from '../shared/settle'
import { useLoseFinish } from '../shared/useLoseFinish'
import { TIE_SUFFIX } from '../shared/useRecordFinish'
import { FACES, MISMATCH_MS, endMismatch, flipCard, initPairs, loseText } from './logic'
import type { PairsState } from './logic'
import './pairs.css'

const RULE = '같은 그림 찾기. 가장 적으면 벌칙'

function tap(fn: () => void) {
  return {
    onPointerDown: () => fn(),
    onKeyDown: (e: KeyboardEvent) => {
      if ((e.key !== 'Enter' && e.key !== ' ') || e.repeat) return
      e.preventDefault()
      fn()
    },
  }
}

export function PairsGame({ order, onFinish, rng = defaultRng }: GameProps & { rng?: Rng }) {
  const [state, setState] = useState<PairsState>(() => initPairs(rng, order.length))
  const stateRef = useRef(state)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const { overlay, lose } = useLoseFinish(onFinish)

  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current)
    },
    [],
  )

  const apply = (s: PairsState) => {
    stateRef.current = s
    setState(s)
  }

  const flip = (i: number) => {
    const prev = stateRef.current
    const next = flipCard(prev, i)
    if (next === prev) return
    apply(next)
    if (next.phase === 'mismatch') {
      playSfx('cardFlip')
      timer.current = setTimeout(() => {
        timer.current = null
        apply(endMismatch(stateRef.current))
      }, MISMATCH_MS)
      return
    }
    if (next.open.length === 1) {
      playSfx('cardFlip')
      return
    }
    if (next.phase !== 'done') {
      playSfx('success')
      return
    }
    const rows = order.map((piece, k) => ({ piece, pairs: next.scores[k] }))
    const s = settleWorst(rows, (r) => r.pairs, 'lower', rng)
    lose(s.loser.piece, loseText(s.loser.pairs) + (s.tie ? TIE_SUFFIX : ''))
  }

  const done = state.phase === 'done'

  return (
    <GameFrame rule={RULE} turn={done ? null : order[state.turn]} overlay={overlay}>
      <div className="pairs-chips">
        {order.map((p, k) => (
          <span
            key={p.id}
            role="img"
            className={'pairs-chip' + (!done && k === state.turn ? ' pairs-now' : '')}
            aria-label={`${pieceLabel(p)} ${state.scores[k]}쌍`}
            data-testid={`pairs-score-${k}`}
          >
            <span className="pairs-dot" style={{ background: p.color }} aria-hidden="true">
              {p.emoji}
            </span>
            {state.scores[k]}
          </span>
        ))}
      </div>
      <div className="pairs-board">
        {state.deck.map((face, i) => {
          const owner = state.owner[i]
          const up = owner !== null || state.open.includes(i)
          return (
            <button
              key={i}
              type="button"
              data-testid={`pairs-card-${i}`}
              aria-label={up ? `카드 ${i + 1}: ${FACES[face]}` : `카드 ${i + 1}`}
              className={'pairs-card' + (owner !== null ? ' pairs-got' : up ? ' pairs-open' : '')}
              style={owner !== null ? { boxShadow: `inset 0 0 0 3px ${order[owner].color}` } : undefined}
              aria-disabled={owner !== null}
              {...tap(() => flip(i))}
            >
              {up ? FACES[face] : ''}
            </button>
          )
        })}
      </div>
    </GameFrame>
  )
}
