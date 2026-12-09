import { useEffect, useRef, useState } from 'react'
import type { GameProps } from '../types'
import { defaultRng } from '../../domain/rng'
import type { Rng } from '../../domain/rng'
import { playSfx } from '../../platform/sound'
import { GameFrame } from '../shared/GameFrame'
import { NextButton } from '../shared/NextButton'
import { RankList } from '../shared/RankList'
import { useScreenGuard } from '../shared/useScreenGuard'
import { useRecordFinish } from '../shared/useRecordFinish'
import {
  START_GUESS,
  clampGuess,
  makeRecord,
  makeSchedules,
  recordText,
  sheepPos,
  whyText,
} from './logic'
import type { SheepRecord } from './logic'
import './sheep.css'

const RULE = '넘은 양만 세기. 가장 많이 틀리면 벌칙'
const TICK_MS = 16
const LANE_GAP = 30
const HOP_PX = 40

type Phase = 'ready' | 'run' | 'guess' | 'done'

export function SheepGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  // 사람마다 다른 양 떼: 시작할 때 사람 수만큼 만들어 둔다
  const [schedules] = useState(() => makeSchedules(rng, order.length))
  const [idx, setIdx] = useState(0)
  const schedule = schedules[Math.min(idx, schedules.length - 1)]
  const [phase, setPhase] = useState<Phase>('ready')
  const [t, setT] = useState(0)
  const [guess, setGuess] = useState(START_GUESS)
  const [records, setRecords] = useState<SheepRecord[]>([])
  const [retry, setRetry] = useState(false)
  const phaseRef = useRef<Phase>('ready')
  const t0 = useRef(0)
  const interval = useRef<ReturnType<typeof setInterval> | null>(null)
  const { guard, prime } = useScreenGuard(now)

  const { ranked, overlay, finish } = useRecordFinish<SheepRecord>({
    onFinish,
    rng,
    score: (r) => r.err,
    worse: 'higher',
    why: whyText,
  })

  const setP = (p: Phase) => {
    phaseRef.current = p
    setPhase(p)
  }
  const stopTick = () => {
    if (interval.current !== null) clearInterval(interval.current)
    interval.current = null
  }
  useEffect(() => stopTick, [])

  // 양이 지나가는 동안 화면이 가려지면 같은 사람이 처음부터 다시 본다
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState !== 'hidden' || phaseRef.current !== 'run') return
      stopTick()
      setT(0)
      setRetry(true)
      setP('ready')
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  const start = () => {
    if (phaseRef.current !== 'ready') return
    playSfx('goBeep')
    t0.current = now()
    setT(0)
    setRetry(false)
    setGuess(START_GUESS)
    setP('run')
    interval.current = setInterval(() => {
      const elapsed = now() - t0.current
      if (elapsed >= schedule.total) {
        stopTick()
        playSfx('chime')
        prime()
        setP('guess')
        return
      }
      setT(elapsed)
    }, TICK_MS)
  }

  const confirm = () => {
    if (phaseRef.current !== 'guess') return
    playSfx('stopClick')
    setRecords((rs) => [...rs, makeRecord(order[idx], guess, schedule.crossed)])
    setP('done')
  }

  const next = () => {
    if (phaseRef.current !== 'done') return
    if (idx + 1 >= order.length) {
      finish(records)
      return
    }
    setIdx(idx + 1)
    setT(0)
    setGuess(START_GUESS)
    setP('ready')
  }

  if (ranked) {
    return (
      <GameFrame rule={RULE} overlay={overlay}>
        <RankList rows={ranked.map((r) => ({ piece: r.piece, text: recordText(r) }))} />
      </GameFrame>
    )
  }

  const piece = order[Math.min(idx, order.length - 1)]
  const isLast = idx + 1 >= order.length
  const step = (d: number) => () => {
    playSfx('tick')
    setGuess((g) => clampGuess(g + d))
  }

  return (
    <GameFrame
      rule={RULE}
      turn={piece}
      footer={
        phase === 'ready' ? (
          <button key="start" type="button" className="rg-btn" onClick={guard(start)}>
            시작
          </button>
        ) : phase === 'guess' ? (
          <button key="confirm" type="button" className="rg-btn" onClick={guard(confirm)}>
            확정
          </button>
        ) : phase === 'done' ? (
          <NextButton key="next" last={isLast} onNext={guard(next)} />
        ) : null
      }
    >
      {phase === 'guess' || phase === 'done' ? (
        <>
          <div className="rg-note">
            {phase === 'guess' ? '울타리 넘은 양 수 선택' : '확정. 정답은 마지막에 공개'}
          </div>
          <div className="rg-big" data-testid="sheep-guess">
            {guess}마리
          </div>
          {phase === 'guess' && (
            <div className="sheep-step">
              <button type="button" className="sheep-step-btn" aria-label="1 줄이기" onClick={step(-1)}>
                −
              </button>
              <button type="button" className="sheep-step-btn" aria-label="1 늘리기" onClick={step(1)}>
                +
              </button>
            </div>
          )}
        </>
      ) : (
        <>
          <div className="sheep-field" data-testid="sheep-field" aria-hidden="true">
            <div className="sheep-fence" />
            {phase === 'run' &&
              schedule.sheep.map((s) => {
                const pos = sheepPos(s, t)
                if (!pos) return null
                return (
                  <span
                    key={s.id}
                    className="sheep-one"
                    data-testid="sheep-one"
                    style={{
                      left: `${pos.x * 100}%`,
                      bottom: 20 + s.lane * LANE_GAP + pos.hop * HOP_PX,
                      // 앱 이모지 글꼴(Tossface)의 양은 오른쪽을 보고 있어서, 되돌아갈 때만 뒤집는다
                      transform: `translateX(-50%) scaleX(${pos.back ? -1 : 1})`,
                    }}
                  >
                    🐑
                  </span>
                )
              })}
          </div>
          <div className="rg-note">
            {phase === 'run'
              ? '되돌아가는 양은 제외'
              : retry
                ? '다시 하기'
                : '양이 10초쯤 지나감. 속으로 세기'}
          </div>
        </>
      )}
    </GameFrame>
  )
}
