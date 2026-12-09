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
import { MAX_MS, SIDE, SOLVED, isSolved, misplaced, makeBoards, recordText, scoreOf, tapTile, whyText } from './logic'
import type { PuzzleRecord, Tiles } from './logic'
import './puzzle.css'

const TICK_MS = 100
const RULE = '1부터 8까지 맞추기. 늦으면 벌칙'
const NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8]

type Phase = 'ready' | 'play' | 'done'

export function PuzzleGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  // 사람마다 다른 판(가장 짧은 풀이 수는 같음): 앞사람이 푼 순서를 따라 할 수 없다
  const [boards] = useState<Tiles[]>(() => makeBoards(order.length, rng))
  const [idx, setIdx] = useState(0)
  const initial = boards[Math.min(idx, order.length - 1)]
  const [phase, setPhase] = useState<Phase>('ready')
  const [tiles, setTiles] = useState<Tiles>(boards[0])
  const [elapsed, setElapsed] = useState(0)
  const [records, setRecords] = useState<PuzzleRecord[]>([])
  const [lastRec, setLastRec] = useState<PuzzleRecord | null>(null)
  const phaseRef = useRef<Phase>('ready')
  const tilesRef = useRef<Tiles>(boards[0])
  const t0 = useRef(0)
  const interval = useRef<ReturnType<typeof setInterval> | null>(null)
  const { guard, prime } = useScreenGuard(now)

  const { ranked, overlay, finish } = useRecordFinish<PuzzleRecord>({
    onFinish,
    rng,
    score: scoreOf,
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

  const end = (solved: boolean) => {
    stopTick()
    prime()
    const ms = solved ? Math.min(MAX_MS, Math.round(now() - t0.current)) : MAX_MS
    const rec: PuzzleRecord = { piece: order[idx], ms, left: solved ? 0 : misplaced(tilesRef.current) }
    playSfx(solved ? 'success' : 'buzz')
    setElapsed(ms)
    setRecords((rs) => [...rs, rec])
    setLastRec(rec)
    setP('done')
  }

  const tap = (n: number) => {
    if (phaseRef.current !== 'play') return
    if (now() - t0.current >= MAX_MS) {
      end(false)
      return
    }
    const cur = tilesRef.current
    const moved = tapTile(cur, cur.indexOf(n))
    if (moved === cur) return
    tilesRef.current = moved
    setTiles(moved)
    playSfx('tapSoft')
    if (isSolved(moved)) end(true)
  }

  const start = () => {
    if (phaseRef.current !== 'ready') return
    tilesRef.current = initial
    setTiles(initial)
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
    tilesRef.current = boards[idx + 1]
    setTiles(boards[idx + 1])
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

  let note = '시작하면 숫자 표시'
  if (phase === 'play') note = '빈칸 옆 숫자 누르기'
  else if (phase === 'done' && lastRec) note = lastRec.left === 0 ? '완성' : recordText(lastRec)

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
      <div className="rg-big" data-testid="puzzle-time">
        {(elapsed / 1000).toFixed(phase === 'done' ? 2 : 1)}초
      </div>
      <div className="puzzle-board" data-testid="puzzle-board">
        {phase === 'ready'
          ? null
          : NUMBERS.map((n) => {
              const at = tiles.indexOf(n)
              const home = SOLVED[at] === n
              return (
                <button
                  key={n}
                  type="button"
                  className={'puzzle-tile' + (home ? ' puzzle-home' : '')}
                  style={{ transform: `translate(${(at % SIDE) * 100}%, ${Math.floor(at / SIDE) * 100}%)` }}
                  data-at={at}
                  disabled={phase !== 'play'}
                  onPointerDown={() => tap(n)}
                >
                  <span>{n}</span>
                </button>
              )
            })}
      </div>
      <div className="rg-note" data-testid="puzzle-note">
        {note}
      </div>
    </GameFrame>
  )
}
