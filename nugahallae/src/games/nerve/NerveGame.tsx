import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent as ReactPointerEvent } from 'react'
import type { GameProps } from '../types'
import { pieceLabel } from '../../domain/pieces'
import { defaultRng } from '../../domain/rng'
import type { Rng } from '../../domain/rng'
import { playSfx } from '../../platform/sound'
import { GameFrame } from '../shared/GameFrame'
import { useLoseFinish } from '../shared/useLoseFinish'
import { SHOW_MS, boomDelay, judgeNerve, scoreAt } from './logic'
import './nerve.css'

const RULE = '터질 때 누르고 있으면 벌칙. 모두 떼면 먼저 뗀 사람'

type Phase = 'ready' | 'run' | 'done'

function columnsFor(n: number): number {
  return n <= 4 ? 2 : 3
}

export function NerveGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  const n = order.length
  const [phase, setPhase] = useState<Phase>('ready')
  const [held, setHeld] = useState<boolean[]>(() => order.map(() => false))
  const [scores, setScores] = useState<(number | null)[]>(() => order.map(() => null))
  const [count, setCount] = useState(0)
  const [boomed, setBoomed] = useState(false)
  const [retry, setRetry] = useState(false)
  const { overlay, lose } = useLoseFinish(onFinish)

  const phaseRef = useRef<Phase>('ready')
  /** pointerId(키보드는 음수) → 누르고 있는 칸 */
  const pointers = useRef(new Map<number, number>())
  const scoresRef = useRef<(number | null)[]>(order.map(() => null))
  const startAt = useRef(0)
  const delay = useRef(0)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const ticker = useRef<ReturnType<typeof setInterval> | null>(null)
  // 창 리스너가 항상 최신 함수를 부르도록 ref에 담는다
  const api = useRef({ now, rng, release: (() => {}) as (pid: number) => void, reset: () => {} })

  const setP = (p: Phase) => {
    phaseRef.current = p
    setPhase(p)
  }
  const stopClock = () => {
    timers.current.forEach(clearTimeout)
    timers.current.length = 0
    if (ticker.current !== null) clearInterval(ticker.current)
    ticker.current = null
  }
  const heldNow = () => {
    const h = order.map(() => false)
    for (const i of pointers.current.values()) h[i] = true
    return h
  }

  /** holding[i]: 터지는 순간 누르고 있었는지(모두 미리 뗐으면 전부 false) */
  const settle = (holding: boolean[]) => {
    stopClock()
    setP('done')
    const final = scoresRef.current.map((s) => s ?? 0)
    setScores(final)
    setBoomed(holding.some(Boolean))
    timers.current.push(
      setTimeout(() => {
        const r = judgeNerve(final, holding, api.current.rng)
        const why = r.boomed ? '터질 때 누르고 있음' : '가장 먼저 뗌'
        lose(order[r.loser], r.lowest.length > 1 ? `${why} (동점자 중 랜덤)` : why)
      }, SHOW_MS),
    )
  }

  const boom = () => {
    if (phaseRef.current !== 'run') return
    const holding = scoresRef.current.map((s) => s === null)
    scoresRef.current = scoresRef.current.map((s) => s ?? 0)
    setCount(scoreAt(delay.current))
    playSfx('boom')
    settle(holding)
  }

  const begin = () => {
    startAt.current = api.current.now()
    delay.current = boomDelay(api.current.rng)
    scoresRef.current = order.map(() => null)
    setScores(scoresRef.current)
    setCount(0)
    setRetry(false)
    setP('run')
    playSfx('goBeep')
    timers.current.push(setTimeout(boom, delay.current))
    ticker.current = setInterval(() => {
      setCount(scoreAt(Math.min(api.current.now() - startAt.current, delay.current)))
    }, 33)
  }

  const hold = (i: number, pid: number) => {
    if (phaseRef.current !== 'ready' || pointers.current.has(pid)) return
    pointers.current.set(pid, i)
    const h = heldNow()
    setHeld(h)
    playSfx('tapSoft')
    if (h.every(Boolean)) begin()
  }

  const release = (pid: number) => {
    const i = pointers.current.get(pid)
    if (i === undefined) return
    pointers.current.delete(pid)
    const h = heldNow()
    if (h[i]) return // 같은 칸을 다른 손가락이 아직 누르고 있다
    setHeld(h)
    if (phaseRef.current !== 'run' || scoresRef.current[i] !== null) return
    const elapsed = api.current.now() - startAt.current
    if (elapsed >= delay.current) {
      // 터지는 순간보다 늦게 뗐다(타이머가 아직 안 돌았을 뿐)
      boom()
      return
    }
    scoresRef.current = scoresRef.current.map((s, k) => (k === i ? scoreAt(elapsed) : s))
    setScores(scoresRef.current)
    playSfx('stopClick')
    if (scoresRef.current.every((s) => s !== null)) settle(order.map(() => false))
  }

  const reset = () => {
    if (phaseRef.current !== 'run') return
    stopClock()
    pointers.current.clear()
    setHeld(order.map(() => false))
    scoresRef.current = order.map(() => null)
    setScores(scoresRef.current)
    setCount(0)
    setRetry(true)
    setP('ready')
  }

  api.current = { now, rng, release, reset }

  useEffect(() => {
    const up = (e: PointerEvent) => api.current.release(e.pointerId)
    // 백그라운드로 가면 진행 중인 판은 무효 → 다시 모두 눌러야 시작
    const vis = () => {
      if (document.visibilityState === 'hidden') api.current.reset()
    }
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    document.addEventListener('visibilitychange', vis)
    const list = timers.current
    return () => {
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      document.removeEventListener('visibilitychange', vis)
      list.forEach(clearTimeout)
      if (ticker.current !== null) clearInterval(ticker.current)
    }
  }, [])

  const down = (e: ReactPointerEvent<HTMLButtonElement>, i: number) => {
    e.preventDefault()
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId)
    } catch {
      /* 캡처 실패는 무시 */
    }
    hold(i, e.pointerId)
  }
  const keyDown = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    if (e.key !== 'Enter' && e.key !== ' ') return
    e.preventDefault()
    if (!e.repeat) hold(i, -1 - i)
  }
  const keyUp = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    if (e.key === 'Enter' || e.key === ' ') release(-1 - i)
  }

  const status = (i: number): string => {
    const s = scores[i]
    if (phase === 'ready') return held[i] ? '누르는 중' : '꾹 누르기'
    if (s !== null) return `${s}점`
    return '누르는 중'
  }

  let guide = '모두 자기 칸 꾹 누르면 시작'
  if (phase === 'ready' && retry) guide = '다시 모두 누르기'
  else if (phase === 'run') guide = '터지기 전에 떼기'
  else if (phase === 'done') guide = boomed ? '펑. 누르고 있던 사람 중 벌칙' : '모두 손 뗌'

  return (
    <GameFrame rule={RULE} guide={guide} overlay={overlay}>
      <div className={'nerve-count' + (boomed ? ' nerve-boom' : '')} data-testid="nerve-count" role="status">
        {boomed ? '펑' : count}
      </div>
      <div
        className="nerve-grid"
        style={{ gridTemplateColumns: `repeat(${columnsFor(n)}, minmax(0, 1fr))` }}
        onLostPointerCapture={(e) => release(e.pointerId)}
        onContextMenu={(e) => e.preventDefault()}
      >
        {order.map((piece, i) => {
          const fixed = phase !== 'ready' && scores[i] !== null
          return (
            <button
              key={piece.id}
              type="button"
              className={'nerve-tile' + (held[i] && !fixed ? ' nerve-held' : '') + (fixed ? ' nerve-fixed' : '')}
              aria-label={pieceLabel(piece)}
              aria-pressed={held[i]}
              style={{ borderColor: piece.color, background: `${piece.color}${held[i] && !fixed ? '59' : '26'}` }}
              onPointerDown={(e) => down(e, i)}
              onKeyDown={(e) => keyDown(e, i)}
              onKeyUp={(e) => keyUp(e, i)}
            >
              <span className="nerve-emoji" aria-hidden="true">
                {piece.emoji}
              </span>
              <span className="nerve-name">
                {piece.colorName} {piece.animalName}
              </span>
              <span className="nerve-status" data-testid={`nerve-status-${i}`}>
                {status(i)}
              </span>
            </button>
          )
        })}
      </div>
    </GameFrame>
  )
}
