import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import type { GameProps } from '../types'
import { defaultRng } from '../../domain/rng'
import type { Rng } from '../../domain/rng'
import { playSfx } from '../../platform/sound'
import { initUpdown, submitGuess } from './logic'
import type { UpdownState } from './logic'
import { TurnLabel } from '../shared/TurnLabel'
import { useLoseFinish } from '../shared/useLoseFinish'
import '../shared/record.css'
import './updown.css'

function Arrow({ up }: { up: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path
        d={up ? 'M12 19V5M5 12l7-7 7 7' : 'M12 5v14M5 12l7 7 7-7'}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function UpdownGame({
  order,
  onFinish,
  rng = defaultRng,
}: GameProps & { rng?: Rng }) {
  const [state, setState] = useState<UpdownState>(() => initUpdown(rng))
  const [text, setText] = useState('')
  const [error, setError] = useState(false)
  const stateRef = useRef(state)
  const inputRef = useRef<HTMLInputElement>(null)
  const histRef = useRef<HTMLDivElement>(null)
  // 알림·진동·결과 화면 이유까지 공용 마무리 흐름에 맡긴다
  const { overlay, lose } = useLoseFinish(onFinish)

  // 들어오자마자 바로 입력할 수 있게 초점을 준다
  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  // 기록이 늘면 최신 칩이 보이게 맨 아래로 내린다
  const count = state.history.length
  useEffect(() => {
    const el = histRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [count])

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    const prev = stateRef.current
    if (prev.phase !== 'playing') return
    const r = submitGuess(prev, text, order)
    if (r.error) {
      playSfx('buzz', { gain: 0.6 })
      setError(true)
      return
    }
    setError(false)
    stateRef.current = r.state
    setState(r.state)
    setText('')
    inputRef.current?.focus()
    if (r.state.hint) playSfx(r.state.hint === 'up' ? 'updown.up' : 'updown.down')
    if (r.state.phase === 'boom' && r.state.loser) {
      lose(r.state.loser, `폭탄 숫자 ${r.state.secret}`, 'boom')
    }
  }

  const boom = state.phase === 'boom'
  const last = state.history[state.history.length - 1]
  const holder = order[state.turn % order.length]

  return (
    <div className="ud-root">
      <div className="ud-bar">{'범위 안에서 숫자 고르기\n폭탄 숫자를 부르면 벌칙'}</div>
      <TurnLabel piece={holder} />
      <div className="ud-range">{boom ? `💥 ${last?.n}` : `${state.lo} ~ ${state.hi}`}</div>
      <div className="ud-hint" role="status">
        {state.hint === 'up' && (
          <span className="ud-up">
            <Arrow up />
            <span>UP</span>
          </span>
        )}
        {state.hint === 'down' && (
          <span className="ud-down">
            <Arrow up={false} />
            <span>DOWN</span>
          </span>
        )}
      </div>
      <div className="ud-hist" ref={histRef} data-testid="ud-hist">
        {state.history.map((h, i) => (
          <span key={i} className="ud-chip">{`${h.piece.emoji} ${h.n}`}</span>
        ))}
      </div>
      <div className="ud-spacer" />
      {overlay && (
        <div className="ud-overlay" role="status">
          {overlay}
        </div>
      )}
      <form className="ud-form" onSubmit={onSubmit}>
        <div className="ud-row">
          <input
            ref={inputRef}
            className="ud-input"
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            placeholder="숫자 입력"
            aria-label="숫자 입력"
            autoComplete="off"
            maxLength={3}
            value={text}
            disabled={boom}
            onChange={(e) => {
              setText(e.target.value)
              setError(false)
            }}
          />
          <button type="submit" className="ud-ok" disabled={boom}>
            확인
          </button>
        </div>
        <p className="ud-error" role="alert">
          {error ? `${state.lo}~${state.hi} 사이 숫자 입력` : ''}
        </p>
      </form>
    </div>
  )
}
