import { useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import type { GameProps } from '../types'
import { defaultRng } from '../../domain/rng'
import type { Rng } from '../../domain/rng'
import { playSfx } from '../../platform/sound'
import { GameFrame } from '../shared/GameFrame'
import { NextButton } from '../shared/NextButton'
import { RankList } from '../shared/RankList'
import { useRecordFinish } from '../shared/useRecordFinish'
import { useScreenGuard } from '../shared/useScreenGuard'
import { MAX_RETRY, PARTIAL_NOTE, SAMPLE_GAP, analyze, failText, pathOf, recordText, whyText } from './logic'
import type { CircleRecord, Pt } from './logic'
import './circle.css'

const RULE = '가장 덜 둥글면 벌칙'
const GUIDE = '한 번에 동그라미 그리기'
/** 한 번에 받는 점 수 상한 */
const MAX_POINTS = 1500

interface Done {
  score: number
  ideal: { cx: number; cy: number; r: number } | null
}

export function CircleGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  const [idx, setIdx] = useState(0)
  const [path, setPath] = useState('')
  const [done, setDone] = useState<Done | null>(null)
  const [records, setRecords] = useState<CircleRecord[]>([])
  const [note, setNote] = useState(GUIDE)
  const points = useRef<Pt[]>([])
  const drag = useRef<number | null>(null)
  const fails = useRef(0)
  const doneRef = useRef(false)
  const { guard, prime } = useScreenGuard(now)

  const { ranked, overlay, finish } = useRecordFinish<CircleRecord>({
    onFinish,
    rng,
    score: (r) => r.score,
    worse: 'lower',
    why: whyText,
  })

  /** 화면 좌표 → 그림판 안의 px 좌표 */
  const toPad = (e: ReactPointerEvent<SVGSVGElement>): Pt => {
    const r = e.currentTarget.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }
  const addPoint = (p: Pt) => {
    const list = points.current
    const last = list[list.length - 1]
    if (list.length >= MAX_POINTS) return
    if (last && Math.hypot(p.x - last.x, p.y - last.y) < SAMPLE_GAP) return
    list.push(p)
  }

  const close = (d: Done) => {
    doneRef.current = true
    playSfx('record')
    prime()
    setDone(d)
    setRecords((rs) => [...rs, { piece: order[idx], score: d.score }])
  }

  const onDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (doneRef.current || drag.current !== null) return
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId)
    } catch {
      // 붙잡지 못해도 그대로 진행한다
    }
    drag.current = e.pointerId
    points.current = [toPad(e)]
    setPath(pathOf(points.current))
    setNote('')
  }
  const onMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (drag.current !== e.pointerId) return
    addPoint(toPad(e))
    setPath(pathOf(points.current))
  }
  const onUp = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (drag.current !== e.pointerId) return
    drag.current = null
    if (doneRef.current) return
    addPoint(toPad(e))
    setPath(pathOf(points.current))
    const res = analyze(points.current)
    if (res.ok) {
      setNote(res.partial ? PARTIAL_NOTE : '')
      close({ score: res.score, ideal: { cx: res.cx, cy: res.cy, r: res.r } })
      return
    }
    fails.current += 1
    if (fails.current > MAX_RETRY) {
      setNote('동그라미 실패')
      close({ score: 0, ideal: null })
      return
    }
    playSfx('buzz')
    setNote(`${failText(res.reason)} (남은 기회 ${MAX_RETRY - fails.current + 1}번)`)
  }
  const onCancel = () => {
    // 전화·알림 등으로 끊긴 획은 세지 않는다
    drag.current = null
    if (doneRef.current) return
    points.current = []
    setPath('')
    setNote(GUIDE)
  }

  const next = () => {
    if (!doneRef.current) return
    if (idx + 1 >= order.length) {
      finish(records)
      return
    }
    doneRef.current = false
    fails.current = 0
    points.current = []
    setIdx(idx + 1)
    setPath('')
    setDone(null)
    setNote(GUIDE)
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

  return (
    <GameFrame
      rule={RULE}
      turn={piece}
      footer={done ? <NextButton key="next" last={isLast} onNext={guard(next)} /> : null}
    >
      <svg
        className="circle-pad"
        data-testid="circle-pad"
        aria-hidden="true"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onCancel}
        onContextMenu={(e) => e.preventDefault()}
      >
        {done?.ideal && (
          <circle className="circle-ideal" data-testid="circle-ideal" cx={done.ideal.cx} cy={done.ideal.cy} r={done.ideal.r} />
        )}
        {path && <path className="circle-ink" data-testid="circle-ink" d={path} stroke={piece.color} />}
      </svg>
      <div className="rg-big circle-score" data-testid="circle-score">
        {done ? `${done.score.toFixed(1)}점` : ''}
      </div>
      <div className="rg-note" data-testid="circle-note">
        {note}
      </div>
    </GameFrame>
  )
}
