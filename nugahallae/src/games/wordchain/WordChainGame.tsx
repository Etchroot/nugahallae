import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import type { GameProps } from '../types'
import { defaultRng } from '../../domain/rng'
import type { Rng } from '../../domain/rng'
import { playSfx } from '../../platform/sound'
import { GameFrame } from '../shared/GameFrame'
import { useLoseFinish } from '../shared/useLoseFinish'
import { useScreenGuard } from '../shared/useScreenGuard'
import { LIMIT_MS, judgeWord, pickStart, startHint } from './logic'
import './wordchain.css'

const TICK_MS = 50
const RULE = '끝 글자로 시작하는 낱말 잇기'

type Phase = 'ready' | 'play'

export function WordChainGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  const n = order.length
  // words[0]은 시작 낱말, 그 뒤는 사람들이 적은 낱말
  const [words, setWords] = useState<string[]>(() => [pickStart(rng)])
  const [phase, setPhase] = useState<Phase>('ready')
  const [text, setText] = useState('')
  const [reason, setReason] = useState('')
  const [left, setLeft] = useState(1)
  const phaseRef = useRef<Phase>('ready')
  const wordsRef = useRef(words)
  const t0 = useRef(0)
  const interval = useRef<ReturnType<typeof setInterval> | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const { overlay, lose, done, isDone } = useLoseFinish(onFinish)
  const { guard } = useScreenGuard(now)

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

  /** 지금 차례인 사람의 순번 */
  const turnIdx = () => (wordsRef.current.length - 1) % n

  const tick = () => {
    if (phaseRef.current !== 'play' || isDone()) return
    const elapsed = now() - t0.current
    if (elapsed >= LIMIT_MS) {
      stop()
      setLeft(0)
      inputRef.current?.blur()
      lose(order[turnIdx()], '시간 초과', 'buzz')
      return
    }
    setLeft(1 - elapsed / LIMIT_MS)
  }
  const tickRef = useRef(tick)
  tickRef.current = tick

  const begin = () => {
    if (phaseRef.current !== 'ready') return
    phaseRef.current = 'play'
    setPhase('play')
    t0.current = now()
    setLeft(1)
    playSfx('goBeep')
    interval.current = setInterval(() => tickRef.current(), TICK_MS)
  }

  // 시작하면 바로 자판이 올라오게 한다
  useEffect(() => {
    if (phase === 'play') inputRef.current?.focus()
  }, [phase])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    tick()
    if (phaseRef.current !== 'play' || isDone()) return
    inputRef.current?.focus()
    if (text.trim() === '') return
    const list = wordsRef.current
    const v = judgeWord(text, list[list.length - 1], list)
    if (!v.ok) {
      // 조건에 안 맞으면 이유만 보여 주고 시간은 계속 흐른다
      setReason(v.reason)
      playSfx('tapSoft')
      return
    }
    wordsRef.current = [...list, v.word]
    setWords(wordsRef.current)
    setText('')
    setReason('')
    t0.current = now()
    setLeft(1)
    playSfx('pop')
  }

  const fake = () => {
    if (phaseRef.current !== 'play' || isDone()) return
    const count = wordsRef.current.length - 1
    if (count < 1) return
    stop()
    inputRef.current?.blur()
    lose(order[(count - 1) % n], '없는 말 입력', 'buzz')
  }

  const prev = words[words.length - 1]
  const piece = order[(words.length - 1) % n]

  return (
    <GameFrame
      rule={RULE}
      turn={piece}
      turnSuffix={phase === 'ready' ? '부터 시작' : '차례'}
      overlay={overlay}
      footer={
        phase === 'ready' ? (
          <button type="button" className="rg-btn" onClick={guard(begin)}>
            시작
          </button>
        ) : words.length > 1 ? (
          <button type="button" className="rg-btn rg-sub" disabled={done} onClick={guard(fake)}>
            앞 낱말은 없는 말
          </button>
        ) : null
      }
    >
      <div className="rg-card">
        <span className="wordchain-word" data-testid="wordchain-word">
          {prev.slice(0, -1)}
          <span className="wordchain-last">{prev.slice(-1)}</span>
        </span>
      </div>
      <div className="wordchain-bar" aria-hidden="true">
        <div
          className={'wordchain-fill' + (left < 0.3 ? ' wordchain-low' : '')}
          data-testid="wordchain-fill"
          style={{ width: `${Math.max(0, left) * 100}%` }}
        />
      </div>
      <p className="rg-note">{startHint(prev)} 글자로 시작하는 낱말 입력</p>
      {phase === 'play' ? (
        <>
          <form className="wordchain-form" onSubmit={submit}>
            <input
              ref={inputRef}
              className="wordchain-input"
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              disabled={done}
              aria-label="낱말 입력"
              placeholder="낱말"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              enterKeyHint="done"
            />
            <button type="submit" className="wordchain-ok" disabled={done}>
              확인
            </button>
          </form>
          <p className="wordchain-reason" role="alert">
            {reason}
          </p>
          {words.length > 1 ? <p className="wordchain-tip">없는 말이면 함께 판단해 아래 버튼</p> : null}
        </>
      ) : (
        <p className="rg-note">한 사람당 12초</p>
      )}
    </GameFrame>
  )
}
