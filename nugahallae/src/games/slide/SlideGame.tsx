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
import { MAX_MS, SIZE, makeBoards, recordText, slideTo, whyText } from './logic'
import type { Dir, SlideRecord } from './logic'
import './slide.css'

const TICK_MS = 100
/** 이만큼 넘게 끌어야 민 것으로 본다(px) */
const SWIPE_PX = 20
const RULE = '밀어서 출구에 멈추기. 가장 느리면 벌칙'

const KEY_DIR: Record<string, Dir> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
}

type Phase = 'ready' | 'play' | 'done'

export function SlideGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  // 사람마다 다른 판(최소 수는 같음): 시작할 때 사람 수만큼 만들어 둔다
  const [boards] = useState(() => makeBoards(rng, order.length))
  const [idx, setIdx] = useState(0)
  const board = boards[Math.min(idx, boards.length - 1)]
  const [phase, setPhase] = useState<Phase>('ready')
  const [pos, setPos] = useState(board.start)
  const [elapsed, setElapsed] = useState(0)
  const [records, setRecords] = useState<SlideRecord[]>([])
  const [lastRec, setLastRec] = useState<SlideRecord | null>(null)
  const phaseRef = useRef<Phase>('ready')
  const posRef = useRef(board.start)
  const t0 = useRef(0)
  const down = useRef<{ x: number; y: number } | null>(null)
  const interval = useRef<ReturnType<typeof setInterval> | null>(null)
  const moveRef = useRef<(d: Dir) => void>(() => {})
  const { guard, prime } = useScreenGuard(now)

  const { ranked, overlay, finish } = useRecordFinish<SlideRecord>({
    onFinish,
    rng,
    score: (r) => r.ms,
    worse: 'higher',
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

  const end = (out: boolean) => {
    stopTick()
    prime()
    const ms = out ? Math.min(MAX_MS, Math.round(now() - t0.current)) : MAX_MS
    const rec: SlideRecord = { piece: order[idx], ms, out }
    playSfx(out ? 'success' : 'buzz')
    setElapsed(ms)
    setRecords((rs) => [...rs, rec])
    setLastRec(rec)
    setP('done')
  }

  const move = (dir: Dir) => {
    if (phaseRef.current !== 'play') return
    if (now() - t0.current >= MAX_MS) {
      end(false)
      return
    }
    const to = slideTo(board, posRef.current, dir)
    if (to === posRef.current) return
    posRef.current = to
    setPos(to)
    playSfx('whoosh')
    if (to === board.exit) end(true)
  }
  moveRef.current = move

  // 방향키로도 밀 수 있다
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const dir = KEY_DIR[e.key]
      if (!dir || phaseRef.current !== 'play') return
      e.preventDefault()
      moveRef.current(dir)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const start = () => {
    if (phaseRef.current !== 'ready') return
    posRef.current = board.start
    setPos(board.start)
    setElapsed(0)
    setLastRec(null)
    t0.current = now()
    playSfx('goBeep')
    setP('play')
    interval.current = setInterval(() => {
      if (phaseRef.current !== 'play') return
      const el = now() - t0.current
      if (el >= MAX_MS) end(false)
      else setElapsed(el)
    }, TICK_MS)
  }

  const next = () => {
    if (phaseRef.current !== 'done') return
    if (idx + 1 >= order.length) {
      finish(records)
      return
    }
    setIdx(idx + 1)
    setLastRec(null)
    setElapsed(0)
    posRef.current = boards[idx + 1].start
    setPos(boards[idx + 1].start)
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
  const row = Math.floor(pos / SIZE)
  const col = pos % SIZE

  let note = '시작 누르면 얼음판 표시'
  if (phase === 'play') note = '판을 상하좌우로 밀기'
  else if (phase === 'done' && lastRec) note = lastRec.out ? '출구 도착' : '시간 종료'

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
      <div className="rg-big" data-testid="slide-time">
        {(elapsed / 1000).toFixed(phase === 'done' ? 2 : 1)}초
      </div>
      <div
        className="slide-board"
        data-testid="slide-board"
        onPointerDown={(e) => {
          down.current = { x: e.clientX, y: e.clientY }
          e.currentTarget.setPointerCapture?.(e.pointerId)
        }}
        onPointerUp={(e) => {
          const from = down.current
          down.current = null
          if (!from) return
          const dx = e.clientX - from.x
          const dy = e.clientY - from.y
          if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_PX) return
          move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up')
        }}
        onPointerCancel={() => {
          down.current = null
        }}
      >
        <div className="slide-cells">
          {Array.from({ length: SIZE * SIZE }, (_, i) => {
            const shown = phase !== 'ready'
            const wall = shown && board.walls.includes(i)
            const exit = shown && i === board.exit
            return (
              <div key={i} className={'slide-cell' + (wall ? ' slide-wall' : '') + (exit ? ' slide-exit' : '')}>
                {exit ? '출구' : null}
              </div>
            )
          })}
        </div>
        {phase === 'ready' ? null : (
          <div
            className="slide-piece"
            data-testid="slide-piece"
            data-pos={pos}
            style={{ transform: `translate(${col * 100}%, ${row * 100}%)` }}
          >
            <span style={{ background: piece.color }}>{piece.emoji}</span>
          </div>
        )}
      </div>
      <div className="rg-note" data-testid="slide-note">
        {note}
      </div>
    </GameFrame>
  )
}
