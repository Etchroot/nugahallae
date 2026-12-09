import { useEffect, useRef, useState } from 'react'
import type { GameProps } from '../types'
import { pieceLabel } from '../../domain/pieces'
import { defaultRng } from '../../domain/rng'
import type { Rng } from '../../domain/rng'
import { haptic } from '../../platform/sdk'
import { notePitch, playSfx, startLoop } from '../../platform/sound'
import type { LoopHandle } from '../../platform/sound'
import { NEED, explode, ignite, initBomb, shakeSeconds, tapBomb } from './logic'
import type { BombState } from './logic'
import { setResultReason } from '../shared/resultDetail'
import { END_EFFECT_MS } from '../shared/timing'
import { TurnLabel } from '../shared/TurnLabel'
import '../shared/record.css'
import './bomb.css'

const TICK_MS = 100
/** 넘긴 직후 이만큼은 탭을 받지 않는다. 앞사람이 연타하던 손이 다음 사람 횟수를 채우지 않게 */
export const PASS_LOCK_MS = 300
const WHY = '손에서 폭탄이 터짐'

export function BombGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  const [state, setState] = useState<BombState>(() => initBomb(rng))
  const [shake, setShake] = useState(0.5)
  const [passKey, setPassKey] = useState(0)
  const [overlay, setOverlay] = useState<string | null>(null)
  const stateRef = useRef(state)
  const t0 = useRef(0)
  const passedAt = useRef(-Infinity)
  const interval = useRef<ReturnType<typeof setInterval> | null>(null)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  // 심지 타는 소리: 속도·높이가 고정이라 남은 시간을 드러내지 않는다
  const fuse = useRef<LoopHandle | null>(null)
  const onFinishRef = useRef(onFinish)
  onFinishRef.current = onFinish

  const commit = (s: BombState) => {
    stateRef.current = s
    setState(s)
  }

  const stopTick = () => {
    if (interval.current !== null) clearInterval(interval.current)
    interval.current = null
    fuse.current?.stop()
    fuse.current = null
  }

  // 백그라운드에서 꺼진 심지 소리를 돌아오면 다시 켠다
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState !== 'visible' || stateRef.current.phase !== 'lit') return
      fuse.current?.stop()
      fuse.current = startLoop('fuse')
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  useEffect(() => {
    const list = timers.current
    return () => {
      list.forEach(clearTimeout)
      list.length = 0
      stopTick()
    }
  }, [])

  const tick = () => {
    const cur = stateRef.current
    if (cur.phase !== 'lit') return
    // 틱 횟수가 아니라 실제 경과 시간으로 센다(백그라운드에서 타이머가 늦어도 심지가 늘어나지 않게)
    const elapsed = now() - t0.current
    if (elapsed >= cur.fuse) {
      stopTick()
      const next = explode(cur, order)
      commit(next)
      void haptic('error')
      playSfx('boom')
      const loser = next.loser
      if (loser) {
        setResultReason(WHY)
        setOverlay(`${pieceLabel(loser)} 펑`)
        timers.current.push(setTimeout(() => onFinishRef.current(loser), END_EFFECT_MS))
      }
      return
    }
    setShake(shakeSeconds(elapsed, cur.fuse))
  }

  const light = () => {
    const cur = stateRef.current
    const next = ignite(cur)
    if (next === cur) return
    commit(next)
    playSfx('bomb.ignite')
    fuse.current = startLoop('fuse')
    t0.current = now()
    interval.current = setInterval(tick, TICK_MS)
  }

  const tap = (e: { button: number }) => {
    if (e.button !== 0) return // 마우스 보조 버튼 무시(터치·펜은 button 0)
    if (now() - passedAt.current < PASS_LOCK_MS) return
    const r = tapBomb(stateRef.current, order)
    if (r.state === stateRef.current) return
    commit(r.state)
    if (r.passed) playSfx('whoosh')
    else playSfx('note', { pitch: notePitch(r.state.taps - 1) })
    if (r.passed) {
      passedAt.current = now()
      void haptic('tap')
      setPassKey((k) => k + 1)
    }
  }

  const lit = state.phase === 'lit'
  const boom = state.phase === 'exploded'
  const holder = order[state.idx % order.length]

  return (
    <div className="bm-root">
      <div className="bm-bar">{'7번 탭해서 넘기기\n손에서 터지면 벌칙'}</div>
      <TurnLabel piece={holder} />
      <div className="bm-stage">
        <div
          key={passKey}
          className={'bm-bomb' + (lit ? ' bm-shake' : '') + (boom ? ' bm-boom' : '')}
          style={lit ? { animationDuration: `${shake}s` } : undefined}
          aria-hidden="true"
        >
          {boom ? '💥' : '💣'}
        </div>
        {overlay && (
          <div className="bm-overlay" role="status">
            {overlay}
          </div>
        )}
      </div>
      <p className="bm-hint">언제 터질지 모름</p>
      {state.phase === 'idle' ? (
        <button type="button" className="bm-tap bm-start" onClick={light}>
          불 붙이기
        </button>
      ) : (
        <button
          type="button"
          className="bm-tap"
          disabled={boom}
          onPointerDown={tap}
          onKeyDown={(e) => {
            if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
              e.preventDefault()
              tap({ button: 0 })
            }
          }}
          onContextMenu={(e) => e.preventDefault()}
        >
          {`넘기기 (${state.taps}/${NEED})`}
        </button>
      )}
    </div>
  )
}
