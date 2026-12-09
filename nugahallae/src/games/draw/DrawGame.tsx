import { useEffect, useRef, useState } from 'react'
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
import { MAX_MS, VIEW_H, VIEW_W, clampMs, pickWords, recordText, toView, whyText } from './logic'
import type { DrawRecord } from './logic'
import './draw.css'

const TICK_MS = 100
const RULE = '그림으로 설명하기. 가장 오래 걸리면 벌칙'

type Phase = 'ready' | 'draw' | 'done'

export function DrawGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  const [words] = useState(() => pickWords(order.length, rng))
  const [idx, setIdx] = useState(0)
  const [phase, setPhase] = useState<Phase>('ready')
  const [peek, setPeek] = useState(false)
  const [seen, setSeen] = useState(false)
  // 선 하나가 "x,y x,y ..." 문자열 하나
  const [lines, setLines] = useState<string[]>([])
  const [left, setLeft] = useState(1)
  const [last, setLast] = useState<DrawRecord | null>(null)
  const phaseRef = useRef<Phase>('ready')
  const idxRef = useRef(0)
  const linesRef = useRef<string[]>([])
  // 손가락(pointerId)마다 그리고 있는 선의 번호
  const active = useRef(new Map<number, number>())
  const records = useRef<DrawRecord[]>([])
  const t0 = useRef(0)
  const interval = useRef<ReturnType<typeof setInterval> | null>(null)
  const { guard, prime } = useScreenGuard(now)

  const { ranked, overlay, finish } = useRecordFinish<DrawRecord>({
    onFinish,
    rng,
    score: (r) => r.ms,
    worse: 'higher',
    why: whyText,
  })

  const stop = () => {
    if (interval.current !== null) clearInterval(interval.current)
    interval.current = null
  }
  useEffect(
    () => () => {
      if (interval.current !== null) clearInterval(interval.current)
    },
    [],
  )

  const setP = (p: Phase) => {
    phaseRef.current = p
    setPhase(p)
  }

  const end = (ms: number) => {
    stop()
    active.current.clear()
    const rec: DrawRecord = { piece: order[idxRef.current], ms: clampMs(ms) }
    records.current = [...records.current, rec]
    setLast(rec)
    setP('done')
  }

  const tick = () => {
    if (phaseRef.current !== 'draw') return
    const elapsed = now() - t0.current
    if (elapsed >= MAX_MS) {
      setLeft(0)
      // 그리던 손가락이 곧바로 다음 버튼을 누르지 않게 한다
      prime()
      playSfx('buzz')
      end(MAX_MS)
      return
    }
    setLeft(1 - elapsed / MAX_MS)
  }
  const tickRef = useRef(tick)
  tickRef.current = tick

  const show = () => {
    if (phaseRef.current !== 'ready') return
    setPeek(true)
    setSeen(true)
  }
  const hide = () => setPeek(false)

  const begin = () => {
    if (phaseRef.current !== 'ready') return
    setPeek(false)
    linesRef.current = []
    setLines([])
    t0.current = now()
    setLeft(1)
    playSfx('goBeep')
    setP('draw')
    interval.current = setInterval(() => tickRef.current(), TICK_MS)
  }

  const guessed = () => {
    tick()
    if (phaseRef.current !== 'draw') return
    playSfx('success')
    end(now() - t0.current)
  }

  const next = () => {
    if (phaseRef.current !== 'done') return
    if (idxRef.current + 1 >= order.length) {
      finish(records.current)
      return
    }
    idxRef.current += 1
    setIdx(idxRef.current)
    linesRef.current = []
    setLines([])
    setLast(null)
    setSeen(false)
    setLeft(1)
    setP('ready')
  }

  const clear = () => {
    if (phaseRef.current !== 'draw') return
    active.current.clear()
    linesRef.current = []
    setLines([])
    playSfx('tapSoft')
  }

  const pointOf = (e: ReactPointerEvent<SVGSVGElement>) => {
    const p = toView(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect())
    return `${p.x},${p.y}`
  }
  const penDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (phaseRef.current !== 'draw') return
    e.preventDefault()
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId)
    } catch {
      /* 캡처 실패는 무시 */
    }
    const p = pointOf(e)
    active.current.set(e.pointerId, linesRef.current.length)
    // 같은 점을 두 번 넣어 톡 찍기만 해도 점이 보이게 한다
    linesRef.current = [...linesRef.current, `${p} ${p}`]
    setLines(linesRef.current)
  }
  const penMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const k = active.current.get(e.pointerId)
    if (k === undefined || phaseRef.current !== 'draw') return
    const copy = [...linesRef.current]
    copy[k] = `${copy[k]} ${pointOf(e)}`
    linesRef.current = copy
    setLines(copy)
  }
  const penUp = (e: ReactPointerEvent<SVGSVGElement>) => {
    active.current.delete(e.pointerId)
  }

  if (ranked) {
    return (
      <GameFrame rule={RULE} overlay={overlay}>
        <RankList rows={ranked.map((r) => ({ piece: r.piece, text: recordText(r) }))} />
      </GameFrame>
    )
  }

  const piece = order[idx]
  const isLast = idx + 1 >= order.length

  return (
    <GameFrame
      rule={RULE}
      turn={piece}
      footer={
        phase === 'ready' ? (
          seen ? (
            <button type="button" className="rg-btn" onClick={guard(begin)}>
              시작
            </button>
          ) : null
        ) : phase === 'draw' ? (
          <button type="button" className="rg-btn" onClick={guard(guessed)}>
            맞혔음
          </button>
        ) : (
          <NextButton last={isLast} onNext={guard(next)} />
        )
      }
    >
      {phase === 'ready' ? (
        <>
          <p className="rg-note">차례인 사람만 화면 보기</p>
          <div className="rg-card">
            <span className={'draw-secret' + (peek ? '' : ' draw-hidden')} data-testid="draw-secret">
              {peek ? words[idx] : '제시어 가림'}
            </span>
          </div>
          <button
            type="button"
            className="rg-btn rg-sub"
            onPointerDown={show}
            onPointerUp={hide}
            onPointerCancel={hide}
            onPointerLeave={hide}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') show()
            }}
            onKeyUp={hide}
            onBlur={hide}
            onContextMenu={(e) => e.preventDefault()}
          >
            제시어 보기
          </button>
          <p className="rg-note">{seen ? '시작 후 60초 안에 그리기' : '누르는 동안만 표시'}</p>
        </>
      ) : (
        <>
          <div className="draw-top">
            <div className="draw-bar" aria-hidden="true">
              <div
                className={'draw-fill' + (left < 0.2 ? ' draw-low' : '')}
                style={{ width: `${Math.max(0, left) * 100}%` }}
              />
            </div>
            {/* 그림판을 덮지 않게 시간 막대 옆에 둔다 */}
            {phase === 'draw' && (
              <button type="button" className="draw-clear" onClick={clear}>
                지우기
              </button>
            )}
          </div>
          <div className="draw-board">
            <svg
              className="draw-canvas"
              data-testid="draw-canvas"
              viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
              role="img"
              aria-label="그림판"
              onPointerDown={penDown}
              onPointerMove={penMove}
              onPointerUp={penUp}
              onPointerCancel={penUp}
              onContextMenu={(e) => e.preventDefault()}
            >
              {lines.map((pts, k) => (
                <polyline key={k} className="draw-line" points={pts} />
              ))}
            </svg>
          </div>
          <p className="rg-note" data-testid="draw-note">
            {phase === 'draw' || !last ? '맞히면 그린 사람이 맞혔음 누르기' : `제시어 ${words[idx]} · ${recordText(last)}`}
          </p>
        </>
      )}
    </GameFrame>
  )
}
