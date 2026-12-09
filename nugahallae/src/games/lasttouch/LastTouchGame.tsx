import { useEffect, useRef, useState } from 'react'
import type { GameProps } from '../types'
import { pieceLabel } from '../../domain/pieces'
import { defaultRng } from '../../domain/rng'
import type { Rng } from '../../domain/rng'
import { haptic } from '../../platform/sdk'
import { playSfx } from '../../platform/sound'
import { PlayerTiles } from '../shared/PlayerTiles'
import { useScreenGuard } from '../shared/useScreenGuard'
import { setResultReason, setResultRows } from '../shared/resultDetail'
import { END_EFFECT_MS } from '../shared/timing'
import { COUNT_STEP_MS, LIMIT_MS, judgeLast, signalDelay } from './logic'
import type { Press } from './logic'
import '../shared/record.css'
import './lasttouch.css'

const RULE = '신호가 뜨면 빨리 누르기\n가장 늦으면 벌칙'

/** 기록이 나온 판은 칸마다 뜬 기록을 서로 견줘 볼 만큼 둔다 */
export const SHOW_TIMES_MS = 2000
const timeText = (t: number | null) => (t === null ? '못 누름' : `${(t / 1000).toFixed(2)}초`)

type Phase = 'ready' | 'count' | 'wait' | 'signal' | 'done'

export function LastTouchGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  const n = order.length
  const [phase, setPhase] = useState<Phase>('ready')
  const [cd, setCd] = useState(3)
  const [pressed, setPressed] = useState<number[]>([])
  const [times, setTimes] = useState<(number | null)[] | null>(null)
  const [lost, setLost] = useState<string | null>(null)
  const [retry, setRetry] = useState(false)
  const phaseRef = useRef<Phase>('ready')
  const pressesRef = useRef<Press[]>([])
  const signalAt = useRef(0)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const onFinishRef = useRef(onFinish)
  onFinishRef.current = onFinish
  const { guard } = useScreenGuard(now)

  const clearTimers = () => {
    timers.current.forEach(clearTimeout)
    timers.current.length = 0
  }
  useEffect(() => clearTimers, [])

  const setP = (p: Phase) => {
    phaseRef.current = p
    setPhase(p)
  }
  const later = (fn: () => void, ms: number) => {
    timers.current.push(setTimeout(fn, ms))
  }

  // 백그라운드로 가면 그 라운드는 무효 → 다시 대기부터
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState !== 'hidden') return
      const p = phaseRef.current
      if (p !== 'count' && p !== 'wait' && p !== 'signal') return
      clearTimers()
      pressesRef.current = []
      setPressed([])
      setRetry(true)
      setP('ready')
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  // 벌칙 알림은 칸 위쪽 안내 자리에 띄운다(칸에 뜬 기록을 가리지 않게)
  const decide = (loser: number, text: string, waitMs: number) => {
    clearTimers()
    setP('done')
    void haptic('error')
    playSfx('loseSting')
    setResultReason(text)
    setLost(`${pieceLabel(order[loser])} ${text}`)
    later(() => onFinishRef.current(order[loser]), waitMs)
  }

  const start = () => {
    if (phaseRef.current !== 'ready') return
    setRetry(false)
    pressesRef.current = []
    setPressed([])
    setCd(3)
    playSfx('countBeep')
    setP('count')
    later(() => {
      setCd(2)
      playSfx('countBeep')
    }, COUNT_STEP_MS)
    later(() => {
      setCd(1)
      playSfx('countBeep')
    }, COUNT_STEP_MS * 2)
    later(() => {
      setP('wait')
      playSfx('tapSoft')
      later(() => {
        signalAt.current = now()
        playSfx('lasttouch.signal')
        setP('signal')
        later(finishRound, LIMIT_MS)
      }, signalDelay(rng))
    }, COUNT_STEP_MS * 3)
  }

  const finishRound = () => {
    if (phaseRef.current !== 'signal') return
    const r = judgeLast(pressesRef.current, n, signalAt.current, rng)
    setTimes(r.times)
    // 결과 화면에서도 기록을 볼 수 있게 빠른 순서로 넘긴다(벌칙자가 맨 끝)
    const rank = order
      .map((_, i) => i)
      .filter((i) => i !== r.loser)
      .sort((a, b) => (r.times[a] ?? Infinity) - (r.times[b] ?? Infinity))
    setResultRows([...rank, r.loser].map((i) => ({ piece: order[i], text: timeText(r.times[i]) })))
    decide(r.loser, r.tie ? '가장 늦음 (동점자 중 랜덤)' : '가장 늦음', SHOW_TIMES_MS)
  }

  const onTileDown = (index: number, at: number) => {
    const p = phaseRef.current
    if (p === 'wait') {
      playSfx('buzz')
      decide(index, '신호 전에 누름', END_EFFECT_MS)
      return
    }
    if (p !== 'signal') return
    // 신호 타이머가 돈 직후 처리됐지만 실제로는 신호보다 먼저 닿은 터치
    if (at < signalAt.current) {
      playSfx('buzz')
      decide(index, '신호 전에 누름', END_EFFECT_MS)
      return
    }
    if (pressesRef.current.some((x) => x.index === index)) return
    pressesRef.current = [...pressesRef.current, { index, at }]
    playSfx('stopClick')
    setPressed(pressesRef.current.map((x) => x.index))
    if (pressesRef.current.length >= n) finishRound()
  }

  let msg = ' '
  if (phase === 'ready') msg = retry ? '다시 하기' : '시작 후 신호 기다리기'
  else if (phase === 'wait') msg = '신호 기다리기'
  else if (phase === 'signal') msg = '지금'
  else if (phase === 'count') msg = String(cd)
  else if (lost) msg = lost

  return (
    <div className="rg-root">
      <div className="rg-bar">{RULE}</div>
      <div className={'lt-field' + (phase === 'signal' ? ' lt-signal' : '')}>
        <div
          className={'lt-msg' + (phase === 'count' ? ' lt-count' : '') + (phase === 'signal' ? ' lt-go' : '') + (lost ? ' lt-lose' : '')}
          data-testid="lasttouch-msg"
          role="status"
        >
          {msg}
        </div>
        <PlayerTiles
          order={order}
          now={now}
          onTileDown={onTileDown}
          disabled={(i) => !(phase === 'wait' || phase === 'signal') || pressed.includes(i)}
          renderStatus={(i) => {
            if (times) return timeText(times[i])
            return pressed.includes(i) ? '누름' : ''
          }}
        />
      </div>
      <div className="rg-after">
        {phase === 'ready' && (
          <button type="button" className="rg-btn" onClick={guard(start)}>
            시작
          </button>
        )}
      </div>
    </div>
  )
}
