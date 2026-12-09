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
  FOOT, KICK_LOCK_MS, MAX_KICKS, canKick, flightMs, groundMs, heightAt, makeRecord, recordText, whyText,
} from './logic'
import type { JegiRecord } from './logic'
import './jegi.css'

const TICK_MS = 16
const RULE = '구간 안에서 차기. 가장 적으면 벌칙'

type Phase = 'ready' | 'play' | 'done'
type EndReason = 'ground' | 'miss' | 'max'

const END_NOTE: Record<EndReason, string> = {
  ground: '바닥에 떨어짐',
  miss: '구간 밖에서 참',
  max: '끝까지 성공',
}

export function JegiGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  const [idx, setIdx] = useState(0)
  const [phase, setPhase] = useState<Phase>('ready')
  const [kicks, setKicks] = useState(0)
  const [height, setHeight] = useState(FOOT)
  const [reason, setReason] = useState<EndReason | null>(null)
  const [records, setRecords] = useState<JegiRecord[]>([])
  const [lastRec, setLastRec] = useState<JegiRecord | null>(null)
  const phaseRef = useRef<Phase>('ready')
  const kicksRef = useRef(0)
  /** 마지막으로 찬(또는 시작한) 시각 */
  const tKick = useRef(0)
  const interval = useRef<ReturnType<typeof setInterval> | null>(null)
  const { guard, prime } = useScreenGuard(now)

  const { ranked, overlay, finish } = useRecordFinish<JegiRecord>({
    onFinish,
    rng,
    score: (r) => r.kicks,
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

  const end = (why: EndReason, h: number) => {
    if (phaseRef.current !== 'play') return
    stopTick()
    const rec = makeRecord(order[idx], kicksRef.current)
    playSfx(why === 'max' ? 'success' : 'buzz')
    prime()
    setHeight(h)
    setReason(why)
    setRecords((rs) => [...rs, rec])
    setLastRec(rec)
    setP('done')
  }

  const start = () => {
    if (phaseRef.current !== 'ready') return
    kicksRef.current = 0
    setKicks(0)
    setHeight(FOOT)
    setReason(null)
    setLastRec(null)
    playSfx('whoosh')
    tKick.current = now()
    setP('play')
    interval.current = setInterval(() => {
      const ms = now() - tKick.current
      if (ms >= groundMs(kicksRef.current)) end('ground', 0)
      else setHeight(heightAt(kicksRef.current, ms))
    }, TICK_MS)
  }

  const kick = () => {
    if (phaseRef.current !== 'play') return
    const t = now()
    const ms = t - tKick.current
    if (ms < KICK_LOCK_MS) return
    // 시작 버튼과 차기 버튼이 같은 자리라, 첫 제기가 오르는 동안의 누름(더블탭)은 무시한다
    if (kicksRef.current === 0 && ms < flightMs(0) / 2) return
    if (ms >= groundMs(kicksRef.current)) {
      end('ground', 0)
      return
    }
    if (!canKick(kicksRef.current, ms)) {
      end('miss', heightAt(kicksRef.current, ms))
      return
    }
    kicksRef.current += 1
    setKicks(kicksRef.current)
    if (kicksRef.current >= MAX_KICKS) {
      end('max', FOOT)
      return
    }
    playSfx('pop')
    tKick.current = t
    setHeight(FOOT)
  }

  const next = () => {
    if (phaseRef.current !== 'done') return
    if (idx + 1 >= order.length) {
      finish(records)
      return
    }
    setIdx(idx + 1)
    setKicks(0)
    setHeight(FOOT)
    setReason(null)
    setLastRec(null)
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

  return (
    <GameFrame
      rule={RULE}
      turn={piece}
      footer={
        phase === 'ready' ? (
          <button key="start" type="button" className="rg-btn" onClick={guard(start)}>
            시작
          </button>
        ) : phase === 'play' ? (
          <button
            key="kick"
            type="button"
            className="rg-btn"
            onPointerDown={kick}
            onKeyDown={(e) => {
              if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
                e.preventDefault()
                kick()
              }
            }}
            onContextMenu={(e) => e.preventDefault()}
          >
            차기
          </button>
        ) : (
          <NextButton key="next" last={isLast} onNext={guard(next)} />
        )
      }
    >
      <div className="rg-note" data-testid="jegi-status">
        {phase === 'ready' && '제기가 파란 구간에 오면 누르기'}
        {phase === 'play' && `${kicks}번`}
        {phase === 'done' && lastRec && reason && `${END_NOTE[reason]} · ${recordText(lastRec)}`}
      </div>
      <div
        className="jegi-yard"
        data-testid="jegi-yard"
        data-height={height.toFixed(3)}
        onPointerDown={kick}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div className="jegi-zone">여기서 차기</div>
        <div className="jegi-ground" />
        <span className="jegi-item" aria-hidden="true" style={{ bottom: `${height * 100}%` }}>
          🪶
        </span>
      </div>
    </GameFrame>
  )
}
