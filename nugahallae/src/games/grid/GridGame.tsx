import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import type { GameProps } from '../types'
import { defaultRng } from '../../domain/rng'
import type { Rng } from '../../domain/rng'
import { playSfx } from '../../platform/sound'
import { GameFrame } from '../shared/GameFrame'
import { NextButton } from '../shared/NextButton'
import { RankList } from '../shared/RankList'
import { useRecordFinish } from '../shared/useRecordFinish'
import { useScreenGuard } from '../shared/useScreenGuard'
import { LIMIT_MS, REVEAL_MS, SHOW_MS, countErrors, emptyGrid, makePatternSets, recordText, whyText } from './logic'
import type { GridRecord } from './logic'
import './grid.css'

const RULE = '칠해진 칸 외우기. 많이 틀리면 벌칙'

type Phase = 'ready' | 'show' | 'paint' | 'reveal' | 'done'

function tap(fn: () => void) {
  return {
    onPointerDown: () => fn(),
    onKeyDown: (e: KeyboardEvent) => {
      if ((e.key !== 'Enter' && e.key !== ' ') || e.repeat) return
      e.preventDefault()
      fn()
    },
  }
}

export function GridGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  // 사람마다 다른 무늬(칠해진 칸 수는 같음)
  const [sets] = useState(() => makePatternSets(rng, order.length))
  const [idx, setIdx] = useState(0)
  const [phase, setPhase] = useState<Phase>('ready')
  const [q, setQ] = useState(0)
  const [painted, setPainted] = useState<boolean[]>(emptyGrid)
  const [roundErrors, setRoundErrors] = useState(0)
  const [left, setLeft] = useState(LIMIT_MS / 1000)
  const [records, setRecords] = useState<GridRecord[]>([])
  const [last, setLast] = useState<GridRecord | null>(null)
  const phaseRef = useRef<Phase>('ready')
  const paintedRef = useRef<boolean[]>(painted)
  const run = useRef({ q: 0, errors: 0 })
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const { guard, prime } = useScreenGuard(now)
  const patterns = sets[Math.min(idx, order.length - 1)]

  const { ranked, overlay, finish } = useRecordFinish<GridRecord>({
    onFinish,
    rng,
    score: (r) => r.errors,
    worse: 'higher',
    why: whyText,
  })

  const clearTimers = () => {
    timers.current.forEach(clearTimeout)
    timers.current.length = 0
  }
  useEffect(() => {
    const list = timers.current
    return () => {
      list.forEach(clearTimeout)
      list.length = 0
    }
  }, [])
  const later = (fn: () => void, ms: number) => {
    timers.current.push(setTimeout(fn, ms))
  }
  const setP = (p: Phase) => {
    phaseRef.current = p
    setPhase(p)
  }
  const setPaint = (cells: boolean[]) => {
    paintedRef.current = cells
    setPainted(cells)
  }

  function showRound(n: number) {
    run.current.q = n
    setQ(n)
    setPaint(emptyGrid())
    setP('show')
    later(() => {
      setP('paint')
      countdown(LIMIT_MS / 1000)
    }, SHOW_MS)
  }

  /** 남은 시간을 1초마다 줄여 보여 주고, 0이 되면 칠한 대로 정한다 */
  function countdown(sec: number) {
    setLeft(sec)
    later(() => {
      if (sec - 1 <= 0) submit()
      else countdown(sec - 1)
    }, 1000)
  }

  function submit() {
    if (phaseRef.current !== 'paint') return
    clearTimers()
    const r = run.current
    const e = countErrors(patterns[r.q], paintedRef.current)
    r.errors += e
    setRoundErrors(e)
    playSfx(e === 0 ? 'success' : 'stopClick')
    setP('reveal')
    later(() => {
      if (r.q + 1 < patterns.length) {
        showRound(r.q + 1)
        return
      }
      const rec: GridRecord = { piece: order[idx], errors: r.errors }
      playSfx('record')
      prime()
      setRecords((rs) => [...rs, rec])
      setLast(rec)
      setP('done')
    }, REVEAL_MS)
  }

  const toggle = (i: number) => {
    if (phaseRef.current !== 'paint') return
    const cells = paintedRef.current.slice()
    cells[i] = !cells[i]
    playSfx('tapSoft')
    setPaint(cells)
  }

  const start = () => {
    if (phaseRef.current !== 'ready') return
    run.current = { q: 0, errors: 0 }
    setLast(null)
    playSfx('goBeep')
    showRound(0)
  }

  const next = () => {
    if (phaseRef.current !== 'done') return
    if (idx + 1 >= order.length) {
      finish(records)
      return
    }
    setIdx(idx + 1)
    setLast(null)
    setPaint(emptyGrid())
    setP('ready')
  }

  if (ranked) {
    return (
      <GameFrame rule={RULE} overlay={overlay}>
        <RankList rows={ranked.map((r) => ({ piece: r.piece, text: recordText(r) }))} />
      </GameFrame>
    )
  }

  const pattern = patterns[q]
  const progress = `${q + 1} / ${patterns.length}`
  const status =
    phase === 'ready'
      ? '칠해진 칸을 1.5초 동안 표시'
      : phase === 'show'
        ? `${progress} · 잘 보기`
        : phase === 'paint'
          ? `${progress} · 칠하기 · ${left}초`
          : phase === 'reveal'
            ? roundErrors === 0
              ? `${progress} · 모두 맞힘`
              : `${progress} · 틀린 칸 ${roundErrors}개`
            : last
              ? recordText(last)
              : ''

  const cellClass = (i: number) => {
    if (phase === 'show') return pattern[i] ? ' grid-on' : ''
    if (phase === 'paint') return painted[i] ? ' grid-on' : ''
    if (phase === 'reveal') {
      if (pattern[i]) return painted[i] ? ' grid-on' : ' grid-missed'
      return painted[i] ? ' grid-wrong' : ''
    }
    return ''
  }

  return (
    <GameFrame
      rule={RULE}
      turn={order[Math.min(idx, order.length - 1)]}
      footer={
        phase === 'ready' ? (
          <button key="start" type="button" className="rg-btn" onClick={guard(start)}>
            시작
          </button>
        ) : phase === 'paint' ? (
          <button key="submit" type="button" className="rg-btn" onClick={guard(submit)}>
            확정
          </button>
        ) : phase === 'done' ? (
          <NextButton key="next" last={idx + 1 >= order.length} onNext={guard(next)} />
        ) : null
      }
    >
      <div className="rg-note" data-testid="grid-status">
        {status}
      </div>
      <div className="grid-board">
        {pattern.map((_, i) => (
          <button
            key={i}
            type="button"
            data-testid={`grid-cell-${i}`}
            aria-label={`칸 ${i + 1}`}
            aria-pressed={phase === 'paint' ? painted[i] : undefined}
            className={'grid-cell' + cellClass(i)}
            {...tap(() => toggle(i))}
          />
        ))}
      </div>
    </GameFrame>
  )
}
