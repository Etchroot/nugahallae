import { useCallback, useEffect, useRef, useState } from 'react'
import type { GameProps } from '../types'
import { pieceLabel } from '../../domain/pieces'
import { defaultRng } from '../../domain/rng'
import type { Rng } from '../../domain/rng'
import { haptic } from '../../platform/sdk'
import { playSfx } from '../../platform/sound'
import { useTapGuard } from '../../app/useTapGuard'
import { TurnLabel } from '../shared/TurnLabel'
import { setResultReason } from '../shared/resultDetail'
import '../shared/record.css'
import { initLiar, resolveLiar, tally } from './logic'
import type { LiarSetup } from './logic'
import './liar.css'

export const DISCUSS_MS = 120_000

type Phase = 'topic' | 'reveal' | 'discuss' | 'vote' | 'result'

interface Result {
  caught: boolean
  loser: number
  /** 최다 득표 동점이라 랜덤으로 지목됐는지 */
  tie: boolean
}

const TIE_SUFFIX = ' (동점자 중 랜덤)'

const fmt = (ms: number) => {
  const s = Math.ceil(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export function LiarGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  const [setup] = useState<LiarSetup>(() => initLiar(rng, order.length))
  const [phase, setPhase] = useState<Phase>('topic')
  const [turn, setTurn] = useState(0)
  const [seen, setSeen] = useState(false)
  const [holding, setHolding] = useState(false)
  const [remaining, setRemaining] = useState(DISCUSS_MS)
  const [voteTurn, setVoteTurn] = useState(0)
  const [selected, setSelected] = useState<number | null>(null)
  const [result, setResult] = useState<Result | null>(null)

  const guard = useTapGuard(now)
  const phaseRef = useRef<Phase>('topic')
  const holdRef = useRef<{ id: number } | null>(null)
  const votes = useRef<number[]>([])
  const finished = useRef(false)
  const nowRef = useRef(now)
  nowRef.current = now

  const go = useCallback((p: Phase) => {
    phaseRef.current = p
    setPhase(p)
    void haptic('tap')
    playSfx(p === 'discuss' ? 'chime' : 'tapSoft')
  }, [])

  const release = useCallback(() => {
    holdRef.current = null
    setHolding(false)
  }, [])

  // 앱이 백그라운드로 가면 카드를 즉시 가린다.
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === 'hidden') release()
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [release])

  // 누르는 동안: 버튼이 pointerup을 못 받는 경우(캡처 실패·WebView 누락)에도 window에서 해제한다.
  useEffect(() => {
    if (!holding) return
    const onEnd = (e: PointerEvent) => {
      if (holdRef.current && holdRef.current.id === e.pointerId) release()
    }
    window.addEventListener('pointerup', onEnd)
    window.addEventListener('pointercancel', onEnd)
    return () => {
      window.removeEventListener('pointerup', onEnd)
      window.removeEventListener('pointercancel', onEnd)
    }
  }, [holding, release])

  // 토론 타이머
  useEffect(() => {
    if (phase !== 'discuss') return
    const start = nowRef.current()
    setRemaining(DISCUSS_MS)
    let lastSec = 11
    const id = setInterval(() => {
      const rem = Math.max(0, DISCUSS_MS - (nowRef.current() - start))
      setRemaining(rem)
      // 마지막 10초는 1초마다 째깍(모두에게 보이는 타이머와 같은 정보)
      const sec = Math.ceil(rem / 1000)
      if (sec <= 10 && sec < lastSec) {
        lastSec = sec
        if (sec > 0) playSfx('tick')
      }
      if (rem <= 0) {
        clearInterval(id)
        if (phaseRef.current === 'discuss') {
          playSfx('buzz', { gain: 0.6 })
          go('vote')
        }
      }
    }, 250)
    return () => clearInterval(id)
  }, [phase, go])

  const nextPerson = () => {
    if (!seen) return
    release()
    if (turn + 1 >= order.length) {
      go('discuss')
    } else {
      setTurn(turn + 1)
      setSeen(false)
      void haptic('tap')
      playSfx('tapSoft')
    }
  }

  const confirmVote = () => {
    if (selected === null) return
    votes.current[voteTurn] = selected
    if (voteTurn + 1 < order.length) {
      setVoteTurn(voteTurn + 1)
      setSelected(null)
      void haptic('tap')
      playSfx('tapSoft')
      return
    }
    const t = tally(votes.current, order.length, rng)
    const res = { ...resolveLiar(t.pointed, setup.liar), tie: t.tie }
    phaseRef.current = 'result'
    setPhase('result')
    setResult(res)
    void haptic('error')
    playSfx(res.caught ? 'success' : 'loseSting')
    setResultReason((res.caught ? '라이어로 지목됨' : '잘못 지목됨') + (res.tie ? TIE_SUFFIX : ''))
  }

  // 라이어와 제시어는 다 같이 확인한 뒤 직접 넘긴다(자동으로 넘어가지 않는다)
  const toResult = () => {
    if (!result || finished.current) return
    finished.current = true
    onFinish(order[result.loser])
  }

  const isLiar = turn === setup.liar

  return (
    <div className="lr-root">
      <div className="lr-bar">{'한 명은 라이어\n투표로 찾기'}</div>

      {phase === 'topic' && (
        <div className="lr-body">
          <div className="lr-topic">주제: {setup.topic}</div>
          <p className="lr-hint">{'모두 같은 주제\n라이어만 제시어 모름'}</p>
          <button type="button" className="lr-btn" onClick={guard(() => go('reveal'))}>
            제시어 확인
          </button>
        </div>
      )}

      {phase === 'reveal' && (
        <div className="lr-body">
          <TurnLabel piece={order[turn]} />
          <div className="lr-cardwrap">
            {holding && (
              <div className="lr-card" role="status">
                {isLiar ? '당신은 라이어' : `제시어: ${setup.word}`}
              </div>
            )}
            <button
              type="button"
              className="lr-hold"
              onPointerDown={(e) => {
                if (holdRef.current || e.button > 0) return
                holdRef.current = { id: e.pointerId }
                // 라이어든 아니든 똑같은 소리(누가 라이어인지 소리로 드러나지 않게)
                playSfx('cardFlip')
                setHolding(true)
                setSeen(true)
                try {
                  e.currentTarget.setPointerCapture?.(e.pointerId)
                } catch {
                  /* 캡처 실패는 무시 */
                }
              }}
              onPointerUp={(e) => {
                if (holdRef.current && holdRef.current.id === e.pointerId) release()
              }}
              onPointerCancel={(e) => {
                if (holdRef.current && holdRef.current.id === e.pointerId) release()
              }}
              onLostPointerCapture={(e) => {
                if (holdRef.current && holdRef.current.id === e.pointerId) release()
              }}
              onPointerLeave={(e) => {
                if (holdRef.current && holdRef.current.id === e.pointerId) release()
              }}
              onBlur={release}
              onContextMenu={(e) => e.preventDefault()}
            >
              꾹 눌러 확인
            </button>
          </div>
          <p className="lr-hint">{'손을 떼면 가려짐\n다른 사람은 화면 보지 않기'}</p>
          <button type="button" className="lr-btn" disabled={!seen} onClick={guard(nextPerson)}>
            다음 사람
          </button>
        </div>
      )}

      {phase === 'discuss' && (
        <div className="lr-body">
          <div className="lr-topic">주제: {setup.topic}</div>
          <div className="lr-timer" role="timer">
            {fmt(remaining)}
          </div>
          <p className="lr-hint">돌아가며 제시어 설명하기</p>
          <button type="button" className="lr-btn" onClick={guard(() => go('vote'))}>
            투표 시작
          </button>
        </div>
      )}

      {phase === 'vote' && (
        <div className="lr-body">
          <TurnLabel piece={order[voteTurn]} suffix="몰래 투표" />
          <p className="lr-hint">{'라이어 같은 사람 선택\n다른 사람은 화면 보지 않기'}</p>
          <div className="lr-grid">
            {order.map((p, i) =>
              i === voteTurn ? null : (
                <button
                  key={p.id}
                  type="button"
                  aria-label={pieceLabel(p)}
                  aria-pressed={selected === i}
                  className={'lr-pick' + (selected === i ? ' lr-on' : '')}
                  onClick={() => {
                    // 누구를 골랐는지 드러나지 않게 모든 칸이 같은 소리(동물 울음은 쓰지 않는다)
                    playSfx('tapSoft')
                    setSelected(i)
                  }}
                >
                  <span className="lr-emoji" aria-hidden="true">
                    {p.emoji}
                  </span>
                  <span aria-hidden="true">
                    {p.colorName} {p.animalName}
                  </span>
                </button>
              ),
            )}
          </div>
          <p className="lr-hint">
            투표 완료 {voteTurn}/{order.length}
          </p>
          <button type="button" className="lr-btn" disabled={selected === null} onClick={guard(confirmVote)}>
            확정
          </button>
        </div>
      )}

      {phase === 'result' && result && (
        <div className="lr-body">
          <div className="lr-overlay" role="status">
            <TurnLabel
              piece={order[result.loser]}
              suffix={(result.caught ? '라이어 벌칙' : '잘못 지목돼 벌칙') + (result.tie ? TIE_SUFFIX : '')}
            />
          </div>
          <dl className="lr-reveal">
            <div>
              <dt>라이어</dt>
              <dd data-testid="liar-who">{pieceLabel(order[setup.liar])}</dd>
            </div>
            <div>
              <dt>제시어</dt>
              <dd data-testid="liar-word">{setup.word}</dd>
            </div>
          </dl>
          <button type="button" className="lr-btn" onClick={guard(toResult)}>
            결과 보기
          </button>
        </div>
      )}
    </div>
  )
}
