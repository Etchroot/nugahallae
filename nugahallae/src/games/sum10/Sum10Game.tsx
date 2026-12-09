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
  MAX_MS,
  PENALTY_MS,
  initialState,
  makeBoards,
  pickCell,
  recordText,
  remaining,
  scoreOf,
  whyText,
} from './logic'
import type { PlayState, Sum10Record } from './logic'
import './sum10.css'

const TICK_MS = 100
const RULE = '합이 10인 짝 지우기. 가장 느리면 벌칙'

type Phase = 'ready' | 'play' | 'done'

export function Sum10Game({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  // 사람마다 자리만 다른 판(숫자 묶음은 같음): 시작할 때 사람 수만큼 만들어 둔다
  const [boards] = useState(() => makeBoards(rng, order.length))
  const [idx, setIdx] = useState(0)
  const board = boards[Math.min(idx, boards.length - 1)]
  const [phase, setPhase] = useState<Phase>('ready')
  const [play, setPlay] = useState<PlayState>(() => initialState(board))
  const [elapsed, setElapsed] = useState(0)
  const [missed, setMissed] = useState(false)
  const [records, setRecords] = useState<Sum10Record[]>([])
  const [lastRec, setLastRec] = useState<Sum10Record | null>(null)
  const phaseRef = useRef<Phase>('ready')
  const playRef = useRef<PlayState>(play)
  const t0 = useRef(0)
  const interval = useRef<ReturnType<typeof setInterval> | null>(null)
  const { guard, prime } = useScreenGuard(now)

  const { ranked, overlay, finish } = useRecordFinish<Sum10Record>({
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

  const put = (s: PlayState) => {
    playRef.current = s
    setPlay(s)
  }

  /** 화면에 보이는 시간: 지난 시간 + 틀려서 더해진 시간 */
  const shownMs = () => Math.min(MAX_MS, now() - t0.current) + playRef.current.misses * PENALTY_MS

  const end = () => {
    stopTick()
    prime()
    const left = remaining(playRef.current.cells)
    const rec: Sum10Record = { piece: order[idx], ms: Math.round(shownMs()), left }
    playSfx(left === 0 ? 'success' : 'buzz')
    setElapsed(rec.ms)
    setRecords((rs) => [...rs, rec])
    setLastRec(rec)
    setP('done')
  }

  const tap = (i: number) => {
    if (phaseRef.current !== 'play') return
    if (now() - t0.current >= MAX_MS) {
      end()
      return
    }
    const { state, result } = pickCell(playRef.current, i)
    if (result === 'ignore') return
    put(state)
    setMissed(result === 'miss')
    if (result === 'match') playSfx('pop')
    else if (result === 'miss') playSfx('buzz')
    else playSfx('tapSoft')
    setElapsed(shownMs())
    if (remaining(state.cells) === 0) end()
  }

  const start = () => {
    if (phaseRef.current !== 'ready') return
    put(initialState(board))
    setElapsed(0)
    setMissed(false)
    setLastRec(null)
    t0.current = now()
    playSfx('goBeep')
    setP('play')
    interval.current = setInterval(() => {
      if (phaseRef.current !== 'play') return
      if (now() - t0.current >= MAX_MS) end()
      else setElapsed(shownMs())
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
    setMissed(false)
    put(initialState(boards[idx + 1]))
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

  let note = '시작 누르면 숫자 표시'
  if (phase === 'play') note = missed ? '합이 10 아님. 1초 추가' : '합이 10인 두 칸 누르기'
  else if (phase === 'done' && lastRec) note = lastRec.left === 0 ? '모두 지움' : `시간 종료 · ${lastRec.left}칸 남음`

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
      <div className="rg-big" data-testid="sum10-time">
        {(elapsed / 1000).toFixed(phase === 'done' ? 2 : 1)}초
      </div>
      <div className="sum10-grid">
        {play.cells.map((v, i) => {
          const cover = phase === 'ready'
          let cls = 'sum10-cell'
          if (cover) cls += ' sum10-cover'
          else if (v === null) cls += ' sum10-gone'
          else if (play.selected === i) cls += ' sum10-on'
          return (
            <button
              key={i}
              type="button"
              className={cls}
              data-testid={`sum10-cell-${i}`}
              aria-pressed={play.selected === i}
              disabled={phase !== 'play' || v === null}
              onPointerDown={() => tap(i)}
            >
              {cover || v === null ? '' : v}
            </button>
          )
        })}
      </div>
      <div className="rg-note" data-testid="sum10-note">
        {note}
      </div>
    </GameFrame>
  )
}
