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
import { DIFFS, MAX_MS, PENALTY_MS, SIZE, makeBoards, makeRecord, recordText, whyText } from './logic'
import type { SpotRecord } from './logic'
import './spotdiff.css'

const RULE = '다른 곳 세 군데 찾기. 가장 느리면 벌칙'
const TICK_MS = 100

type Phase = 'ready' | 'playing' | 'done'

export function SpotdiffGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  // 사람마다 다른 판: 시작할 때 사람 수만큼 만들어 둔다
  const [boards] = useState(() => makeBoards(rng, order.length))
  const [idx, setIdx] = useState(0)
  const board = boards[Math.min(idx, boards.length - 1)]
  const [phase, setPhase] = useState<Phase>('ready')
  const [shown, setShown] = useState(0)
  const [found, setFound] = useState<number[]>([])
  /** 마지막으로 잘못 누른 칸 */
  const [missAt, setMissAt] = useState<number | null>(null)
  const [records, setRecords] = useState<SpotRecord[]>([])
  const [lastRec, setLastRec] = useState<SpotRecord | null>(null)
  const run = useRef({ phase: 'ready' as Phase, t0: 0, penalty: 0, found: [] as number[] })
  const interval = useRef<ReturnType<typeof setInterval> | null>(null)
  const { guard, prime } = useScreenGuard(now)

  const { ranked, overlay, finish } = useRecordFinish<SpotRecord>({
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

  const elapsed = () => now() - run.current.t0 + run.current.penalty

  const end = (ms: number) => {
    stopTick()
    run.current.phase = 'done'
    const rec = makeRecord(order[idx], ms)
    playSfx('record')
    prime()
    setRecords((rs) => [...rs, rec])
    setLastRec(rec)
    setPhase('done')
  }

  const start = () => {
    if (run.current.phase !== 'ready') return
    run.current = { phase: 'playing', t0: now(), penalty: 0, found: [] }
    playSfx('goBeep')
    setShown(0)
    setFound([])
    setMissAt(null)
    setPhase('playing')
    interval.current = setInterval(() => {
      const e = elapsed()
      if (e >= MAX_MS) end(MAX_MS)
      else setShown(e)
    }, TICK_MS)
  }

  const tap = (i: number) => {
    const r = run.current
    if (r.phase !== 'playing' || r.found.includes(i)) return
    if (!board.diffs.includes(i)) {
      r.penalty += PENALTY_MS
      playSfx('buzz')
      setMissAt(i)
      setShown(Math.min(elapsed(), MAX_MS))
      return
    }
    r.found = [...r.found, i]
    playSfx('pop')
    setFound(r.found)
    setMissAt(null)
    if (r.found.length >= DIFFS) end(Math.min(elapsed(), MAX_MS))
  }

  const next = () => {
    if (run.current.phase !== 'done') return
    if (idx + 1 >= order.length) {
      finish(records)
      return
    }
    run.current.phase = 'ready'
    setIdx(idx + 1)
    setLastRec(null)
    setFound([])
    setMissAt(null)
    setPhase('ready')
  }

  if (ranked) {
    return (
      <GameFrame rule={RULE} overlay={overlay}>
        <RankList rows={ranked.map((r) => ({ piece: r.piece, text: recordText(r) }))} />
      </GameFrame>
    )
  }

  const piece = order[Math.min(idx, order.length - 1)]
  const footer =
    phase === 'ready' ? (
      <button key="start" type="button" className="rg-btn" onClick={guard(start)}>
        시작
      </button>
    ) : phase === 'done' ? (
      <NextButton key="next" last={idx + 1 >= order.length} onNext={guard(next)} />
    ) : (
      <p className="rg-note" data-testid="progress">
        찾은 곳 {found.length} / {DIFFS} · {(shown / 1000).toFixed(1)}초{missAt !== null ? ' · 오답 +1초' : ''}
      </p>
    )

  const mark = (i: number) => (found.includes(i) ? ' spotdiff-found' : '')

  return (
    <GameFrame rule={RULE} turn={piece} footer={footer}>
      {phase === 'ready' && <p className="rg-note">시작 누르면 두 판 표시</p>}
      {phase === 'playing' && (
        <div className="spotdiff-boards">
          <div className="spotdiff-board" data-testid="top-board" aria-label="위 판">
            {board.top.map((e, i) => (
              <div key={i} className={'spotdiff-cell' + mark(i)}>
                {e}
              </div>
            ))}
          </div>
          <div className="spotdiff-board" data-testid="bottom-board" aria-label="아래 판">
            {board.bottom.map((e, i) => (
              <button
                key={i}
                type="button"
                data-testid={`cell-${i}`}
                aria-label={`아래 판 ${Math.floor(i / SIZE) + 1}행 ${(i % SIZE) + 1}열`}
                aria-pressed={found.includes(i)}
                className={'spotdiff-cell spotdiff-tap' + mark(i) + (missAt === i ? ' spotdiff-miss' : '')}
                onClick={() => tap(i)}
              >
                {e}
              </button>
            ))}
          </div>
        </div>
      )}
      {phase === 'done' && lastRec && (
        <>
          <div className="rg-big">{recordText(lastRec)}</div>
          <p className="rg-note">{lastRec.ms >= MAX_MS ? '시간 종료' : '세 군데 모두 찾음'}</p>
        </>
      )}
    </GameFrame>
  )
}
