import { useEffect, useRef, useState } from 'react'
import type { GameProps } from '../types'
import { defaultRng } from '../../domain/rng'
import type { Rng } from '../../domain/rng'
import { playSfx } from '../../platform/sound'
import { GameFrame } from '../shared/GameFrame'
import { NextButton } from '../shared/NextButton'
import { RankList } from '../shared/RankList'
import { useRecordFinish } from '../shared/useRecordFinish'
import { useScreenGuard } from '../shared/useScreenGuard'
import { BASE, DROP_LOCK_MS, LIMIT_MS, MAX_FLOORS, land, movingX, recordText, whyText } from './logic'
import type { Block, StackRecord } from './logic'
import './stack.css'

const TICK_MS = 16
const RULE = '블록 맞춰 쌓기. 가장 적게 쌓으면 벌칙'
/** 무대에 한 번에 보이는 줄 수(더 높이 쌓으면 아래쪽이 화면 밖으로 내려간다) */
const ROWS = 10

type Phase = 'ready' | 'running' | 'done'

export function StackGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  const [idx, setIdx] = useState(0)
  const [phase, setPhase] = useState<Phase>('ready')
  const [blocks, setBlocks] = useState<Block[]>([BASE])
  const [moveX, setMoveX] = useState(0)
  const [miss, setMiss] = useState<Block | null>(null)
  const [records, setRecords] = useState<StackRecord[]>([])
  const [note, setNote] = useState('')
  const phaseRef = useRef<Phase>('ready')
  const blocksRef = useRef<Block[]>([BASE])
  const t0 = useRef(0)
  const blockT0 = useRef(0)
  const interval = useRef<ReturnType<typeof setInterval> | null>(null)
  const { guard, prime } = useScreenGuard(now)

  const { ranked, overlay, finish } = useRecordFinish<StackRecord>({
    onFinish,
    rng,
    score: (r) => r.floors,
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
  const reset = () => {
    blocksRef.current = [BASE]
    setBlocks([BASE])
    setMiss(null)
    setMoveX(0)
  }
  const floorsNow = () => blocksRef.current.length - 1

  const closeTurn = (why: string) => {
    stopTick()
    playSfx('record')
    prime()
    setRecords((rs) => [...rs, { piece: order[idx], floors: floorsNow() }])
    setNote(why)
    setP('done')
  }

  // 화면을 벗어나면 진행 중인 시도는 무효 → 같은 사람이 처음부터 다시
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState !== 'hidden' || phaseRef.current !== 'running') return
      stopTick()
      reset()
      setNote('다시 하기')
      setP('ready')
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  const start = () => {
    if (phaseRef.current !== 'ready') return
    playSfx('goBeep')
    reset()
    setNote('')
    t0.current = now()
    blockT0.current = t0.current
    setP('running')
    interval.current = setInterval(() => {
      const t = now()
      if (t - t0.current >= LIMIT_MS) {
        closeTurn('시간 종료')
        return
      }
      const top = blocksRef.current[blocksRef.current.length - 1]
      setMoveX(movingX(top.w, floorsNow(), t - blockT0.current))
    }, TICK_MS)
  }

  const drop = () => {
    if (phaseRef.current !== 'running') return
    const t = now()
    const elapsed = t - blockT0.current
    if (elapsed < DROP_LOCK_MS || t - t0.current >= LIMIT_MS) return
    const top = blocksRef.current[blocksRef.current.length - 1]
    const x = movingX(top.w, floorsNow(), elapsed)
    const landed = land(top, x)
    if (!landed) {
      setMiss({ x, w: top.w })
      playSfx('buzz')
      closeTurn('겹치지 않음')
      return
    }
    blocksRef.current = [...blocksRef.current, landed]
    setBlocks(blocksRef.current)
    playSfx('pop')
    if (floorsNow() >= MAX_FLOORS) {
      closeTurn('끝까지 쌓음')
      return
    }
    blockT0.current = t
    setMoveX(movingX(landed.w, floorsNow(), 0))
  }

  const next = () => {
    if (phaseRef.current !== 'done') return
    if (idx + 1 >= order.length) {
      finish(records)
      return
    }
    setIdx(idx + 1)
    reset()
    setNote('')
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
  const floors = blocks.length - 1
  const top = blocks[blocks.length - 1]
  // 움직이는 블록이 늘 위에서 둘째 줄 안쪽에 오도록 아래 줄을 내린다
  const offset = Math.max(0, blocks.length - (ROWS - 2))
  const rowStyle = (row: number, b: Block) => ({
    left: `${b.x * 100}%`,
    width: `${b.w * 100}%`,
    bottom: `${((row - offset) * 100) / ROWS}%`,
  })

  return (
    <GameFrame
      rule={RULE}
      turn={piece}
      footer={
        phase === 'ready' ? (
          <button key="start" type="button" className="rg-btn" onClick={guard(start)}>
            시작
          </button>
        ) : phase === 'running' ? (
          <button
            key="drop"
            type="button"
            className="rg-btn rg-danger"
            onPointerDown={drop}
            onKeyDown={(e) => {
              if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
                e.preventDefault()
                drop()
              }
            }}
            onContextMenu={(e) => e.preventDefault()}
          >
            놓기
          </button>
        ) : (
          <NextButton key="next" last={isLast} onNext={guard(next)} />
        )
      }
    >
      <div className="rg-big stack-count" data-testid="stack-count">
        {floors}층
      </div>
      <div className="stack-field" data-testid="stack-field" aria-hidden="true" onPointerDown={drop}>
        {blocks.map((b, i) =>
          i >= offset ? (
            <div
              key={i}
              className={'stack-block' + (i === 0 ? ' stack-base' : '')}
              style={{ ...rowStyle(i, b), background: i === 0 ? undefined : piece.color }}
            />
          ) : null,
        )}
        {phase === 'running' && (
          <div
            className="stack-block stack-moving"
            data-testid="stack-moving"
            style={{ ...rowStyle(blocks.length, { x: moveX, w: top.w }), background: piece.color }}
          />
        )}
        {miss && <div className="stack-block stack-miss" style={rowStyle(blocks.length, miss)} />}
      </div>
      <div className="rg-note">{note}</div>
    </GameFrame>
  )
}
