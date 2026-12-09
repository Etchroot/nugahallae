import { useEffect, useRef, useState } from 'react'
import type { MouseEvent, PointerEvent } from 'react'
import type { GameProps } from '../types'
import { haptic } from '../../platform/sdk'
import { playSfx } from '../../platform/sound'
import { TurnLabel } from '../shared/TurnLabel'
import { useLoseFinish } from '../shared/useLoseFinish'
import { SWITCH_IGNORE_MS, WHY_LATE, judgeTap, limitMs, nextNumber, wrongWhy } from './logic'
import type { TapAction } from './logic'
import '../shared/record.css'
import './clap369.css'

type Phase = 'ready' | 'run'

export function Clap369Game({
  order,
  onFinish,
  now = () => performance.now(),
}: GameProps & { now?: () => number }) {
  const [turn, setTurn] = useState(0)
  const [n, setN] = useState(1)
  const [phase, setPhase] = useState<Phase>('ready')
  const [retry, setRetry] = useState(false)
  const [claps, setClaps] = useState(0)
  const [runId, setRunId] = useState(0)
  const { overlay, lose: loseFinish, done, isDone } = useLoseFinish(onFinish)

  const ref = useRef({ turn: 0, n: 1, phase: 'ready' as Phase, claps: 0, deadline: 0, lockUntil: 0 })
  const limitTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const nowRef = useRef(now)
  nowRef.current = now

  const clearLimit = () => {
    if (limitTimer.current !== null) clearTimeout(limitTimer.current)
    limitTimer.current = null
  }

  useEffect(
    () => () => {
      if (limitTimer.current !== null) clearTimeout(limitTimer.current)
    },
    [],
  )

  const lose = (why: string) => {
    const r = ref.current
    if (r.phase !== 'run' || isDone()) return
    clearLimit()
    loseFinish(order[r.turn % order.length], why)
  }
  const loseRef = useRef(lose)
  loseRef.current = lose
  const isDoneRef = useRef(isDone)
  isDoneRef.current = isDone

  /** 지금 숫자의 제한 시간을 새로 건다 */
  const arm = () => {
    const r = ref.current
    const limit = limitMs(r.n)
    r.deadline = nowRef.current() + limit
    clearLimit()
    limitTimer.current = setTimeout(() => loseRef.current(WHY_LATE), limit)
    setRunId((v) => v + 1)
  }

  // 백그라운드로 가면 진행 중인 시도는 무효: 같은 사람 준비 화면부터 다시
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState !== 'hidden') return
      const r = ref.current
      if (r.phase !== 'run' || isDoneRef.current()) return
      if (limitTimer.current !== null) clearTimeout(limitTimer.current)
      limitTimer.current = null
      r.phase = 'ready'
      r.claps = 0
      r.lockUntil = nowRef.current() + SWITCH_IGNORE_MS
      setClaps(0)
      setPhase('ready')
      setRetry(true)
    }
    document.addEventListener('visibilitychange', onHide)
    return () => document.removeEventListener('visibilitychange', onHide)
  }, [])

  // 준비 버튼은 첫 숫자(와 화면이 꺼졌다 돌아온 뒤)에만 누른다
  const start = () => {
    const r = ref.current
    if (r.phase !== 'ready' || nowRef.current() < r.lockUntil) return
    r.phase = 'run'
    r.claps = 0
    playSfx('tapSoft')
    setClaps(0)
    setRetry(false)
    setPhase('run')
    arm()
  }

  const act = (action: TapAction) => {
    const r = ref.current
    if (r.phase !== 'run' || isDone()) return
    // 방금 넘어온 숫자에 앞사람의 연타가 들어가지 않게 잠깐 무시한다
    if (nowRef.current() < r.lockUntil) return
    // 짝 소리는 맞든 틀리든 같다(판정은 그다음에 화면과 함께 알린다)
    playSfx(action === 'clap' ? 'clap.clap' : 'whoosh', action === 'clap' ? undefined : { gain: 0.6 })
    if (nowRef.current() >= r.deadline) return lose(WHY_LATE)
    const res = judgeTap(r.n, r.claps, action)
    if (res === 'wrong') return lose(wrongWhy(r.n, action))
    if (res === 'continue') {
      r.claps += 1
      setClaps(r.claps)
      return
    }
    // 맞으면 준비 화면 없이 바로 다음 숫자·다음 사람
    r.claps = 0
    r.turn = (r.turn + 1) % order.length
    r.n = nextNumber(r.n)
    r.lockUntil = nowRef.current() + SWITCH_IGNORE_MS
    void haptic('tap')
    playSfx('chime', { gain: 0.5 })
    setClaps(0)
    setTurn(r.turn)
    setN(r.n)
    arm()
  }

  const onPointer = (action: TapAction) => (e: PointerEvent) => {
    e.preventDefault()
    act(action)
  }
  // 키보드: 브라우저가 Enter(keydown)·Space(keyup)에서 click(detail 0)을 한 번씩 보낸다. keydown은 막지 않는다.
  // 포인터 입력은 pointerdown에서 이미 처리하고 이때 click은 detail >= 1이라 무시한다.
  const onClick = (action: TapAction) => (e: MouseEvent) => {
    if (e.detail === 0) act(action)
  }

  const player = order[turn % order.length]
  return (
    <div className="c3-root">
      <div className="c3-bar">{'3·6·9 개수만큼 짝\n틀리거나 늦으면 벌칙'}</div>
      {phase === 'ready' && (
        <div className="c3-stage">
          <div className="c3-turn">
            <TurnLabel piece={player} suffix={retry ? '차례' : '부터 시작'} />
          </div>
          {retry && <p className="c3-retry">다시 하기</p>}
          <button
            type="button"
            className="c3-ready"
            onPointerDown={(e) => {
              e.preventDefault()
              start()
            }}
            onClick={(e) => {
              if (e.detail === 0) start()
            }}
          >
            준비 완료
          </button>
          <p className="c3-hint">맞히면 바로 다음 사람 차례</p>
        </div>
      )}
      {phase !== 'ready' && (
        <div className="c3-stage">
          <div className="c3-turn">
            <TurnLabel piece={player} />
          </div>
          <div key={n} className="c3-num" aria-live="off">
            {n}
          </div>
          {/* 친 횟수만 보여 준다(쳐야 할 횟수는 드러내지 않는다) */}
          <div className="c3-claps" data-testid="c3-claps">
            {Array.from({ length: claps }, (_, i) => (
              <span key={i} className="c3-clap-dot" />
            ))}
          </div>
          <div className="c3-limit" aria-hidden="true">
            <div
              key={runId}
              className="c3-limit-fill"
              style={{ animationDuration: `${limitMs(n)}ms` }}
            />
          </div>
          <div className="c3-btns">
            <button
              type="button"
              className="c3-btn c3-skip"
              disabled={done}
              onPointerDown={onPointer('skip')}
              onClick={onClick('skip')}
            >
              숫자 넘기기
            </button>
            <button
              type="button"
              className="c3-btn c3-clap"
              disabled={done}
              onPointerDown={onPointer('clap')}
              onClick={onClick('clap')}
            >
              짝
            </button>
          </div>
          {overlay && (
            <div className="c3-overlay" role="status">
              {overlay}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
