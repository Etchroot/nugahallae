import { useEffect, useRef, useState } from 'react'
import type { GameProps } from '../types'
import type { Piece } from '../../domain/pieces'
import { defaultRng } from '../../domain/rng'
import type { Rng } from '../../domain/rng'
import { playSfx } from '../../platform/sound'
import { GameFrame } from '../shared/GameFrame'
import { NextButton } from '../shared/NextButton'
import { RankList } from '../shared/RankList'
import { useScreenGuard } from '../shared/useScreenGuard'
import { useRecordFinish } from '../shared/useRecordFinish'
import { MAX_STAGE, SLOT_NAMES, makeStageSets, recordText, scoreOf, slotsAfter, whyText } from './logic'
import type { CupsRecord } from './logic'
import './cups.css'

const TICK_MS = 16
/** 공이 든 컵을 보여 주는 시간 */
export const SHOW_MS = 800
/** 고른 뒤 결과를 보여 주는 시간 */
export const REVEAL_MS = 700
const RULE = '공 든 컵 찾기. 적게 맞히면 벌칙'

type Phase = 'ready' | 'show' | 'mix' | 'pick' | 'reveal' | 'done'

export function CupsGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  // 사람마다 새 문제(단계별 교환 횟수·속도는 같다): 앞사람의 정답 자리를 베낄 수 없다
  const [stageSets] = useState(() => makeStageSets(order.length, rng))
  const [idx, setIdx] = useState(0)
  const stages = stageSets[Math.min(idx, stageSets.length - 1)]
  const stagesRef = useRef(stages)
  stagesRef.current = stages
  const [phase, setPhase] = useState<Phase>('ready')
  const [stageIdx, setStageIdx] = useState(0)
  const [step, setStep] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [cleared, setCleared] = useState(0)
  const [records, setRecords] = useState<CupsRecord[]>([])
  const phaseRef = useRef<Phase>('ready')
  const stageRef = useRef(0)
  const stepRef = useRef(0)
  const clearedRef = useRef(0)
  const okRef = useRef(false)
  const pickMs = useRef(0)
  const t0 = useRef(0)
  const interval = useRef<ReturnType<typeof setInterval> | null>(null)
  const { guard, prime } = useScreenGuard(now)

  const { ranked, overlay, finish } = useRecordFinish<CupsRecord>({
    onFinish,
    rng,
    score: scoreOf,
    worse: 'lower',
    why: whyText,
  })

  const stopTick = () => {
    if (interval.current !== null) clearInterval(interval.current)
    interval.current = null
  }
  useEffect(() => stopTick, [])

  const enter = (p: Phase) => {
    phaseRef.current = p
    t0.current = now()
    setPhase(p)
  }

  const showStage = (s: number) => {
    stageRef.current = s
    stepRef.current = 0
    setStageIdx(s)
    setStep(0)
    setPicked(null)
    enter('show')
  }

  const endTurn = () => {
    stopTick()
    prime()
    setRecords((rs) => [...rs, { piece: order[idx], cleared: clearedRef.current, pickMs: pickMs.current }])
    enter('done')
  }

  const tick = () => {
    const el = now() - t0.current
    const stage = stagesRef.current[stageRef.current]
    const p = phaseRef.current
    if (p === 'show') {
      if (el >= SHOW_MS) enter('mix')
    } else if (p === 'mix') {
      const n = stage.swaps.length
      if (el >= n * stage.ms) {
        enter('pick')
        return
      }
      const k = Math.min(n, Math.floor(el / stage.ms) + 1)
      if (k !== stepRef.current) {
        stepRef.current = k
        setStep(k)
        playSfx('tapSoft')
      }
    } else if (p === 'reveal') {
      if (el < REVEAL_MS) return
      if (okRef.current && stageRef.current + 1 < MAX_STAGE) showStage(stageRef.current + 1)
      else endTurn()
    }
  }

  const start = () => {
    if (phaseRef.current !== 'ready') return
    clearedRef.current = 0
    pickMs.current = 0
    setCleared(0)
    showStage(0)
    interval.current = setInterval(tick, TICK_MS)
  }

  const pick = (cup: number) => {
    if (phaseRef.current !== 'pick') return
    const ok = cup === stages[stageRef.current].ball
    pickMs.current = now() - t0.current
    okRef.current = ok
    if (ok) {
      clearedRef.current += 1
      setCleared(clearedRef.current)
    }
    playSfx(ok ? 'success' : 'buzz')
    setPicked(cup)
    enter('reveal')
  }

  const next = () => {
    if (phaseRef.current !== 'done') return
    if (idx + 1 >= order.length) {
      finish(records)
      return
    }
    setIdx(idx + 1)
    setStageIdx(0)
    setStep(0)
    setPicked(null)
    setCleared(0)
    enter('ready')
  }

  if (ranked) {
    return (
      <GameFrame rule={RULE} overlay={overlay}>
        <RankList rows={ranked.map((r) => ({ piece: r.piece, text: recordText(r) }))} />
      </GameFrame>
    )
  }

  const piece: Piece = order[Math.min(idx, order.length - 1)]
  const isLast = idx + 1 >= order.length
  const stage = stages[stageIdx]
  const shownStep = phase === 'show' || phase === 'ready' ? 0 : phase === 'mix' ? step : stage.swaps.length
  const slots = slotsAfter(stage.swaps, shownStep)
  const ballOpen = phase === 'show' || phase === 'reveal' || phase === 'done'

  let note = '시작하면 공 든 컵을 잠깐 보여 줌'
  if (phase === 'show') note = `${stageIdx + 1}단계: 공 든 컵 확인`
  else if (phase === 'mix') note = `${stageIdx + 1}단계: 섞는 중`
  else if (phase === 'pick') note = '공 든 컵 선택 · 동점은 빠른 순'
  else if (phase === 'reveal') note = picked === stage.ball ? '정답' : '오답, 여기 있었음'
  else if (phase === 'done') note = cleared >= MAX_STAGE ? '끝까지 다 맞힘' : `맞힌 단계 ${cleared}`

  let footer = null
  if (phase === 'ready') {
    footer = (
      <button key="start" type="button" className="rg-btn" onClick={guard(start)}>
        시작
      </button>
    )
  } else if (phase === 'done') {
    footer = <NextButton key="next" last={isLast} onNext={guard(next)} />
  }

  return (
    <GameFrame rule={RULE} turn={piece} footer={footer}>
      <div className="rg-big" data-testid="cups-cleared">
        {phase === 'ready' ? `최대 ${MAX_STAGE}단계` : `${cleared} / ${MAX_STAGE}`}
      </div>
      <div className="cups-table">
        {slots.map((slot, cup) => {
          const open = ballOpen && cup === stage.ball
          const wrong = (phase === 'reveal' || phase === 'done') && picked === cup && cup !== stage.ball
          return (
            <button
              key={cup}
              type="button"
              className={'cups-cup' + (open ? ' cups-up' : '') + (wrong ? ' cups-wrong' : '')}
              style={{
                transform: `translateX(${slot * 100}%)`,
                transitionDuration: `${phase === 'mix' ? Math.round(stage.ms * 0.85) : 0}ms`,
              }}
              aria-label={`${SLOT_NAMES[slot]} 컵`}
              disabled={phase !== 'pick'}
              onPointerDown={() => pick(cup)}
              onClick={() => pick(cup)}
            >
              {open ? <span className="cups-ball" data-testid="cups-ball" /> : null}
              <span className="cups-body" />
            </button>
          )
        })}
      </div>
      <div className="rg-note" data-testid="cups-note">
        {note}
      </div>
    </GameFrame>
  )
}
