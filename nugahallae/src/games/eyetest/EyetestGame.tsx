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
import {
  DIR_LABEL,
  LIMIT_MS,
  MAX_STAGE,
  RING_GAP,
  RING_R,
  gapRotation,
  pickDir,
  recordText,
  sizeAt,
  whyText,
} from './logic'
import type { Dir, EyeRecord } from './logic'
import './eyetest.css'

const TICK_MS = 100
/** 새 고리가 나온 직후의 연타를 막는 시간 */
export const ANSWER_LOCK_MS = 200
const RULE = '고리의 트인 쪽 맞히기. 통과 단계 적으면 벌칙'
/** 방향 버튼을 실제 방향과 같은 자리에 놓는다(위 / 왼쪽·아래·오른쪽) */
const PAD: Dir[] = ['up', 'left', 'down', 'right']

const ARROW_TURN: Record<Dir, number> = { up: 0, right: 90, down: 180, left: 270 }

type Phase = 'ready' | 'play' | 'done'

function DirArrow({ dir }: { dir: Dir }) {
  return (
    <svg
      aria-hidden="true"
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ transform: `rotate(${ARROW_TURN[dir]}deg)` }}
    >
      <path d="M12 19V5M6 11l6-6 6 6" />
    </svg>
  )
}

export function EyetestGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  const [idx, setIdx] = useState(0)
  const [phase, setPhase] = useState<Phase>('ready')
  const [stage, setStage] = useState(0)
  const [dir, setDir] = useState<Dir>('right')
  const [passed, setPassed] = useState(0)
  const [endNote, setEndNote] = useState('')
  /** 이번 단계의 남은 시간 비율(1 → 0) */
  const [left, setLeft] = useState(1)
  const [records, setRecords] = useState<EyeRecord[]>([])
  const phaseRef = useRef<Phase>('ready')
  const stageRef = useRef(0)
  const dirRef = useRef<Dir>('right')
  const t0 = useRef(0)
  const interval = useRef<ReturnType<typeof setInterval> | null>(null)
  const { guard, prime } = useScreenGuard(now)

  const { ranked, overlay, finish } = useRecordFinish<EyeRecord>({
    onFinish,
    rng,
    score: (r) => r.passed,
    worse: 'lower',
    why: whyText,
  })

  const stopTick = () => {
    if (interval.current !== null) clearInterval(interval.current)
    interval.current = null
  }
  useEffect(() => stopTick, [])

  const setP = (p: Phase) => {
    phaseRef.current = p
    setPhase(p)
  }

  const showRing = (s: number, prev?: Dir) => {
    // 방향은 사람마다, 단계마다 새로 뽑는다(외우기 방지)
    const d = pickDir(rng, prev)
    stageRef.current = s
    dirRef.current = d
    t0.current = now()
    setStage(s)
    setDir(d)
    setLeft(1)
  }

  const end = (count: number, note: string) => {
    stopTick()
    prime()
    setPassed(count)
    setEndNote(note)
    setRecords((rs) => [...rs, { piece: order[idx], passed: count }])
    setP('done')
  }

  const start = () => {
    if (phaseRef.current !== 'ready') return
    setPassed(0)
    setEndNote('')
    showRing(0)
    playSfx('goBeep')
    setP('play')
    interval.current = setInterval(() => {
      if (phaseRef.current !== 'play') return
      const el = now() - t0.current
      if (el >= LIMIT_MS) {
        setLeft(0)
        playSfx('buzz')
        end(stageRef.current, '시간 초과')
      } else {
        setLeft(1 - el / LIMIT_MS)
      }
    }, TICK_MS)
  }

  const answer = (d: Dir) => {
    if (phaseRef.current !== 'play') return
    const el = now() - t0.current
    if (el < ANSWER_LOCK_MS) return
    if (el >= LIMIT_MS) {
      playSfx('buzz')
      end(stageRef.current, '시간 초과')
      return
    }
    const s = stageRef.current
    if (d !== dirRef.current) {
      playSfx('buzz')
      const right = dirRef.current
      end(s, `트인 쪽은 ${DIR_LABEL[right]}`)
      return
    }
    playSfx('pop')
    if (s + 1 >= MAX_STAGE) {
      end(MAX_STAGE, '모두 맞힘')
      return
    }
    setPassed(s + 1)
    showRing(s + 1, dirRef.current)
  }

  const next = () => {
    if (phaseRef.current !== 'done') return
    if (idx + 1 >= order.length) {
      finish(records)
      return
    }
    setIdx(idx + 1)
    setStage(0)
    setPassed(0)
    setEndNote('')
    setLeft(1)
    setP('ready')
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
  const size = sizeAt(stage)
  const around = 2 * Math.PI * RING_R

  let note = `총 ${MAX_STAGE}단계. 한 번에 5초 안에 고르기`
  if (phase === 'play') note = `${stage + 1}단계 · 통과 ${passed}`
  else if (phase === 'done') note = `통과 ${passed}단계 · ${endNote}`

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
      <div className="eyetest-board">
        {phase === 'ready' ? null : (
          <svg
            className="eyetest-ring"
            data-testid="eyetest-ring"
            data-dir={dir}
            width={size}
            height={size}
            viewBox="0 0 100 100"
            role="img"
            aria-label="한쪽이 트인 고리"
          >
            <circle
              cx="50"
              cy="50"
              r={RING_R}
              strokeWidth="20"
              strokeDasharray={`${around - RING_GAP} ${RING_GAP}`}
              transform={`rotate(${gapRotation(dir)} 50 50)`}
            />
          </svg>
        )}
      </div>
      <div className="eyetest-bar" aria-hidden="true">
        <div
          className={'eyetest-fill' + (left < 0.3 ? ' eyetest-low' : '')}
          data-testid="eyetest-time"
          style={{ width: `${(phase === 'ready' ? 1 : left) * 100}%` }}
        />
      </div>
      <div className="rg-note" data-testid="eyetest-note">
        {note}
      </div>
      <div className="eyetest-pad">
        {PAD.map((d) => (
          <button
            key={d}
            type="button"
            className={`rg-choice eyetest-dir eyetest-${d}`}
            disabled={phase !== 'play'}
            onClick={() => answer(d)}
          >
            <DirArrow dir={d} />
            {DIR_LABEL[d]}
          </button>
        ))}
      </div>
    </GameFrame>
  )
}
