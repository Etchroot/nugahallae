import { useEffect, useRef, useState } from 'react'
import type { GameProps } from '../types'
import { defaultRng } from '../../domain/rng'
import type { Rng } from '../../domain/rng'
import { haptic } from '../../platform/sdk'
import { playSfx, playTickTrain } from '../../platform/sound'
import { useTapGuard } from '../../app/useTapGuard'
import { TurnLabel } from '../shared/TurnLabel'
import { setResultReason } from '../shared/resultDetail'
import { SPIN_STEPS, cardsOf, drawCard, pickPlayer, spinDelays } from './logic'
import type { CardKind } from './logic'
import '../shared/record.css'
import './truthdare.css'

const DELAYS = spinDelays()
const STEPS = SPIN_STEPS
/** 룰렛이 도는 시간(약 2.4초). 점점 느려지다 멈춘다 */
export const SPIN_MS = DELAYS.reduce((a, b) => a + b, 0)
/** 멈춘 뒤 걸린 칸을 보여 주는 시간: 누가 걸렸는지 읽을 만큼 */
export const HOLD_MS = 1000
/** 완료를 누른 뒤 결과 화면으로 넘어가기까지. 걸린 사람은 이미 화면에 나와 있어 기다리지 않는다 */
export const DONE_MS = 60

type Phase = 'start' | 'spin' | 'choose' | 'card' | 'done'

export function TruthdareGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  const [phase, setPhase] = useState<Phase>('start')
  const [selected, setSelected] = useState(0)
  const [hl, setHl] = useState(0)
  const [kind, setKind] = useState<CardKind>('truth')
  const [card, setCard] = useState(0)
  const [swapped, setSwapped] = useState(false)

  const guard = useTapGuard(now)
  const used = useRef<Record<CardKind, number[]>>({ truth: [], dare: [] })
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const onFinishRef = useRef(onFinish)
  onFinishRef.current = onFinish

  useEffect(() => {
    const ts = timers.current
    return () => {
      ts.forEach(clearTimeout)
      ts.length = 0
    }
  }, [])

  const start = () => {
    if (phase !== 'start') return
    const chosen = pickPlayer(rng, order.length) // 결과는 이미 정해졌고, 아래는 보여 주는 연출이다.
    setSelected(chosen)
    const n = order.length
    // 마지막 틱(step === STEPS)이 정확히 chosen에 닿도록 시작 칸을 역산한다.
    const at = (step: number) => (((chosen + step - STEPS) % n) + n) % n
    setHl(at(0))
    setPhase('spin')
    let step = 0
    const tick = () => {
      step++
      setHl(at(step))
      playSfx('tick')
      if (step >= STEPS) {
        void haptic('tap')
        playSfx('chime')
        // 걸린 칸이 하이라이트된 채 머문 뒤 선택 화면으로 넘어간다.
        timers.current.push(setTimeout(() => setPhase('choose'), HOLD_MS))
        return
      }
      timers.current.push(setTimeout(tick, DELAYS[step]))
    }
    timers.current.push(setTimeout(tick, DELAYS[0]))
  }

  const choose = (k: CardKind) => {
    if (phase !== 'choose') return
    const idx = drawCard(k, used.current[k], rng)
    used.current[k].push(idx)
    playSfx('cardFlip')
    setKind(k)
    setCard(idx)
    setPhase('card')
  }

  const swap = () => {
    if (phase !== 'card' || swapped) return
    const idx = drawCard(kind, used.current[kind], rng)
    used.current[kind].push(idx)
    setCard(idx)
    setSwapped(true)
    playTickTrain([0, 0.03, 0.06, 0.09, 0.12, 0.15])
  }

  const done = () => {
    if (phase !== 'card') return
    setPhase('done')
    playSfx('success')
    const loser = order[selected]
    setResultReason('룰렛에 걸림')
    timers.current.push(setTimeout(() => onFinishRef.current(loser), DONE_MS))
  }

  return (
    <div className="td-root">
      <div className="td-bar">걸리면 진실 질문이나 미션 수행</div>
      <div className="td-body">
        {(phase === 'start' || phase === 'spin') && (
          <>
            <div className="td-grid">
              {order.map((p, i) => (
                <div
                  key={p.id}
                  className={'td-chip' + (phase === 'spin' && i === hl ? ' td-hl' : '')}
                >
                  <span className="td-emoji" aria-hidden="true">
                    {p.emoji}
                  </span>
                  <span>
                    {p.colorName} {p.animalName}
                  </span>
                </div>
              ))}
            </div>
            <button
              type="button"
              className="td-btn"
              disabled={phase === 'spin'}
              onClick={guard(start)}
            >
              시작
            </button>
          </>
        )}

        {phase === 'choose' && (
          <>
            <TurnLabel piece={order[selected]} suffix="걸림" />
            <div className="td-choices">
              <button type="button" className="td-btn" onClick={guard(() => choose('truth'))}>
                진실
              </button>
              <button type="button" className="td-btn td-alt" onClick={guard(() => choose('dare'))}>
                미션
              </button>
            </div>
          </>
        )}

        {(phase === 'card' || phase === 'done') && (
          <>
            <TurnLabel piece={order[selected]} suffix="걸림" />
            <div className="td-kind">{kind === 'truth' ? '진실' : '미션'}</div>
            <div className="td-card">{cardsOf(kind)[card]}</div>
            <button
              type="button"
              className="td-btn td-ghost"
              disabled={swapped || phase === 'done'}
              onClick={guard(swap)}
            >
              카드 바꾸기
            </button>
            <button type="button" className="td-btn" disabled={phase === 'done'} onClick={guard(done)}>
              완료
            </button>
          </>
        )}
      </div>
    </div>
  )
}
