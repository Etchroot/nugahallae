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
import {
  BOX,
  MIN_STROKE,
  cutResult,
  makePolygons,
  pctText,
  pointsAttr,
  recordText,
  strokeLength,
  whyText,
} from './logic'
import type { Cut, HalveRecord, Pt } from './logic'
import './halve.css'

const RULE = '반반에서 가장 벗어나면 벌칙'
const GUIDE = '선을 한 번 그어 반으로 나누기'

export function HalveGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  // 사람마다 다른 도형(꼭짓점 수는 같음)
  const [shapes] = useState(() => makePolygons(rng, order.length))
  const [idx, setIdx] = useState(0)
  const [draft, setDraft] = useState<{ a: Pt; b: Pt } | null>(null)
  const [cut, setCut] = useState<(Cut & { a: Pt; b: Pt }) | null>(null)
  const [records, setRecords] = useState<HalveRecord[]>([])
  const [note, setNote] = useState(GUIDE)
  const drag = useRef<{ id: number; a: Pt } | null>(null)
  const cutRef = useRef(false)
  const { guard, prime } = useScreenGuard(now)
  const shape = shapes[Math.min(idx, order.length - 1)]

  const { ranked, overlay, finish } = useRecordFinish<HalveRecord>({
    onFinish,
    rng,
    score: (r) => r.diff,
    worse: 'higher',
    why: whyText,
  })

  /** 화면 좌표 → 판 좌표. 크기를 잴 수 없으면 1:1로 본다 */
  const toBoard = (e: ReactPointerEvent<SVGSVGElement>): Pt => {
    const r = e.currentTarget.getBoundingClientRect()
    const s = r.width > 0 ? BOX / r.width : 1
    return { x: (e.clientX - r.left) * s, y: (e.clientY - r.top) * s }
  }

  const onDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (cutRef.current || drag.current) return
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId)
    } catch {
      // 붙잡지 못해도 그대로 진행한다
    }
    const a = toBoard(e)
    drag.current = { id: e.pointerId, a }
    setDraft({ a, b: a })
  }
  const onMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    setDraft({ a: d.a, b: toBoard(e) })
  }
  const onUp = (e: ReactPointerEvent<SVGSVGElement>) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    drag.current = null
    setDraft(null)
    if (cutRef.current) return
    const b = toBoard(e)
    if (strokeLength(d.a, b) < MIN_STROKE) {
      setNote('선을 더 길게 긋기')
      return
    }
    const res = cutResult(shape, d.a, b)
    if (!res) {
      setNote('도형을 지나가게 다시 긋기')
      return
    }
    cutRef.current = true
    playSfx('stopClick')
    playSfx('record')
    prime()
    setCut({ ...res, a: d.a, b })
    setRecords((rs) => [...rs, { piece: order[idx], pct: res.pct, diff: res.diff }])
    setNote('')
  }
  const onCancel = () => {
    drag.current = null
    setDraft(null)
  }

  const next = () => {
    if (!cutRef.current) return
    if (idx + 1 >= order.length) {
      finish(records)
      return
    }
    cutRef.current = false
    setIdx(idx + 1)
    setCut(null)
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
  // 자른 선은 판 끝까지 이어서 보여 준다
  const longLine = (a: Pt, b: Pt) => {
    const len = strokeLength(a, b) || 1
    const k = (BOX * 2) / len
    return { x1: a.x - (b.x - a.x) * k, y1: a.y - (b.y - a.y) * k, x2: b.x + (b.x - a.x) * k, y2: b.y + (b.y - a.y) * k }
  }

  return (
    <GameFrame
      rule={RULE}
      turn={piece}
      footer={cut ? <NextButton key="next" last={isLast} onNext={guard(next)} /> : null}
    >
      <svg
        className="halve-board"
        viewBox={`0 0 ${BOX} ${BOX}`}
        data-testid="halve-board"
        aria-hidden="true"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onCancel}
        onContextMenu={(e) => e.preventDefault()}
      >
        {cut ? (
          <>
            <polygon className="halve-part" data-testid="halve-part" points={pointsAttr(cut.parts[0])} fill={piece.color} />
            <polygon className="halve-part halve-part-b" data-testid="halve-part" points={pointsAttr(cut.parts[1])} />
            <line className="halve-line" {...longLine(cut.a, cut.b)} />
          </>
        ) : (
          <polygon className="halve-shape" data-testid="halve-shape" points={pointsAttr(shape)} />
        )}
        {draft && (
          <line className="halve-line halve-draft" x1={draft.a.x} y1={draft.a.y} x2={draft.b.x} y2={draft.b.y} />
        )}
      </svg>
      <div className="rg-big halve-ratio" data-testid="halve-ratio">
        {cut ? pctText(cut.pct) : ''}
      </div>
      <div className="rg-note" data-testid="halve-note">
        {note}
      </div>
    </GameFrame>
  )
}
