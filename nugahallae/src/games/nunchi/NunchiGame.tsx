import { useEffect, useRef, useState } from 'react'
import type { GameProps } from '../types'
import { defaultRng } from '../../domain/rng'
import type { Rng } from '../../domain/rng'
import { notePitch, playSfx } from '../../platform/sound'
import { PlayerTiles } from '../shared/PlayerTiles'
import { useScreenGuard } from '../shared/useScreenGuard'
import { useLoseFinish } from '../shared/useLoseFinish'
import { COUNT_STEP_MS, OVERLAP_MS, findOverlapGroup, judge, overlapReason } from './logic'
import type { Press } from './logic'
import '../shared/record.css'
import './nunchi.css'

const RULE = '동시에 누르면 벌칙\n마지막까지 못 누르면 벌칙'

type Phase = 'ready' | 'count' | 'play' | 'done'

export function NunchiGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  const n = order.length
  const [phase, setPhase] = useState<Phase>('ready')
  const [cd, setCd] = useState(3)
  const [pressed, setPressed] = useState<number[]>([])
  const [clash, setClash] = useState<number[]>([])
  const { overlay, lose } = useLoseFinish(onFinish)
  const [retry, setRetry] = useState(false)
  const phaseRef = useRef<Phase>('ready')
  const pressesRef = useRef<Press[]>([])
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const { guard } = useScreenGuard(now)

  const clearTimers = () => {
    timers.current.forEach(clearTimeout)
    timers.current.length = 0
    if (settleTimer.current !== null) clearTimeout(settleTimer.current)
    settleTimer.current = null
  }
  useEffect(() => clearTimers, [])

  const setP = (p: Phase) => {
    phaseRef.current = p
    setPhase(p)
  }
  const later = (fn: () => void, ms: number) => {
    timers.current.push(setTimeout(fn, ms))
  }

  // 백그라운드로 가면 진행 중인 시도는 무효 → 처음부터 다시
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState !== 'hidden') return
      if (phaseRef.current !== 'count' && phaseRef.current !== 'play') return
      clearTimers()
      pressesRef.current = []
      setPressed([])
      setRetry(true)
      setP('ready')
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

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
      setP('play')
      playSfx('goBeep')
    }, COUNT_STEP_MS * 3)
  }

  const conclude = () => {
    settleTimer.current = null
    if (phaseRef.current !== 'play') return
    const presses = pressesRef.current
    const v = judge(presses, n, rng)
    setP('done')
    if (v && v.kind === 'last') {
      lose(order[v.loser], '끝까지 못 누름')
      return
    }
    // 겹친 사람을 모두 보여 주고, 그중 무작위로 한 명이라는 것을 알린다
    const group = v ? v.group : [presses[presses.length - 1].index]
    const loser = v ? v.loser : group[0]
    setClash(group)
    lose(order[loser], overlapReason(group.map((i) => order[i])), 'nunchi.clash')
  }

  const onTileDown = (index: number, at: number) => {
    if (phaseRef.current !== 'play') return
    if (pressesRef.current.some((p) => p.index === index)) return
    pressesRef.current = [...pressesRef.current, { index, at }]
    playSfx('pop', { pitch: notePitch(pressesRef.current.length - 1) })
    setPressed(pressesRef.current.map((p) => p.index))
    // 겹침이 보이거나 n-1명이 눌렀으면 곧 판가름. 같은 순간 눌린 다른 손가락(연쇄)을 기다렸다가 확정한다.
    const pending = findOverlapGroup(pressesRef.current) !== null || pressesRef.current.length >= n - 1
    if (!pending) return
    if (settleTimer.current !== null) clearTimeout(settleTimer.current)
    settleTimer.current = setTimeout(conclude, OVERLAP_MS)
  }

  let guide = ' '
  if (phase === 'ready') guide = retry ? '다시 하기' : '둘러앉아 손가락 준비'
  else if (phase === 'play') guide = '차례 없이 자기 칸 한 번 누르기'

  return (
    <div className="rg-root">
      <div className="rg-bar">{RULE}</div>
      <div className="nu-field">
        {phase === 'count' ? (
          <div className="nu-count" data-testid="nunchi-count" role="status">
            {cd}
          </div>
        ) : (
          <div className="nu-guide" role="status">
            {guide}
          </div>
        )}
        <PlayerTiles
          order={order}
          now={now}
          onTileDown={onTileDown}
          disabled={(i) => phase !== 'play' || pressed.includes(i)}
          renderStatus={(i) => {
            if (clash.includes(i)) return <span className="nu-clash">겹침</span>
            const k = pressed.indexOf(i)
            return k >= 0 ? `${k + 1}번` : ''
          }}
        />
        {overlay && (
          <div className="rg-overlay" role="status">
            {overlay}
          </div>
        )}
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
