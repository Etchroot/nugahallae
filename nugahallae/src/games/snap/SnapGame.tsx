import { useEffect, useRef, useState } from 'react'
import type { GameProps } from '../types'
import { defaultRng } from '../../domain/rng'
import type { Rng } from '../../domain/rng'
import { playSfx } from '../../platform/sound'
import { GameFrame } from '../shared/GameFrame'
import { PlayerTiles } from '../shared/PlayerTiles'
import { useLoseFinish } from '../shared/useLoseFinish'
import { useScreenGuard } from '../shared/useScreenGuard'
import { FLIP_MS, FRUITS, LIMIT_MS, firstMatchFlip, judgeSnap, nextPair } from './logic'
import type { Hit, Pair } from './logic'
import './snap.css'

const RULE = '같은 그림이면 치기. 가장 늦으면 벌칙'

type Phase = 'ready' | 'flip' | 'match' | 'done'

export function SnapGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  const n = order.length
  const [phase, setPhase] = useState<Phase>('ready')
  const [pair, setPair] = useState<Pair | null>(null)
  const [flipNo, setFlipNo] = useState(0)
  const [pressed, setPressed] = useState<number[]>([])
  const [early, setEarly] = useState<number | null>(null)
  const phaseRef = useRef<Phase>('ready')
  const pairRef = useRef<Pair | null>(null)
  const hits = useRef<Hit[]>([])
  const matchAt = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const { overlay, lose } = useLoseFinish(onFinish)
  const { guard } = useScreenGuard(now)

  const stop = () => {
    if (timer.current !== null) clearTimeout(timer.current)
    timer.current = null
  }
  useEffect(() => stop, [])

  const setP = (p: Phase) => {
    phaseRef.current = p
    setPhase(p)
  }

  const finish = () => {
    if (phaseRef.current !== 'match') return
    stop()
    setP('done')
    const r = judgeSnap(hits.current, n, rng)
    const tie = r.group.length > 1 ? ' (동점자 중 랜덤)' : ''
    lose(order[r.loser], (r.kind === 'missed' ? '못 침' : '가장 늦음') + tie)
  }

  const tooEarly = (i: number) => {
    stop()
    setP('done')
    setEarly(i)
    lose(order[i], '다른 그림에 침', 'buzz')
  }

  const start = () => {
    if (phaseRef.current !== 'ready') return
    const matchFlip = firstMatchFlip(rng)
    let no = 0
    const show = (match: boolean) => {
      pairRef.current = nextPair(rng, pairRef.current, match)
      setPair(pairRef.current)
      setFlipNo(no)
      playSfx('cardFlip')
    }
    const tick = () => {
      no += 1
      const match = no === matchFlip
      show(match)
      if (match) {
        matchAt.current = now()
        setP('match')
        timer.current = setTimeout(finish, LIMIT_MS)
      } else {
        timer.current = setTimeout(tick, FLIP_MS)
      }
    }
    hits.current = []
    setP('flip')
    show(false)
    timer.current = setTimeout(tick, FLIP_MS)
  }

  const onTileDown = (i: number, at: number) => {
    const p = phaseRef.current
    if (p === 'flip') {
      tooEarly(i)
      return
    }
    if (p !== 'match') return
    // 같은 그림 타이머가 돈 직후 처리됐지만 실제로는 바뀌기 전에 닿은 터치
    if (at < matchAt.current) {
      tooEarly(i)
      return
    }
    if (hits.current.some((h) => h.index === i)) return
    hits.current = [...hits.current, { index: i, at }]
    setPressed(hits.current.map((h) => h.index))
    playSfx('stopClick')
    if (hits.current.length >= n) finish()
  }

  const same = pair !== null && pair[0] === pair[1]
  let guide = '같은 그림이면 자기 칸 치기'
  if (phase === 'flip') guide = '다른 그림이면 기다리기'
  else if (phase === 'match') guide = '지금 치기'
  else if (phase === 'done') guide = same ? '같은 그림' : '다른 그림'

  return (
    <GameFrame
      rule={RULE}
      guide={guide}
      overlay={overlay}
      footer={
        phase === 'ready' ? (
          <button type="button" className="rg-btn" onClick={guard(start)}>
            시작
          </button>
        ) : null
      }
    >
      <div className={'snap-cards' + (same ? ' snap-same' : '')} data-testid="snap-cards" data-flip={flipNo}>
        {[0, 1].map((k) => (
          <div key={`${k}-${flipNo}`} className="snap-card" data-testid={`snap-card-${k}`}>
            {pair ? FRUITS[pair[k]] : '?'}
          </div>
        ))}
      </div>
      <PlayerTiles
        order={order}
        now={now}
        onTileDown={onTileDown}
        disabled={(i) => !(phase === 'flip' || phase === 'match') || pressed.includes(i)}
        renderStatus={(i) => {
          if (early === i) return '먼저 침'
          if (pressed.includes(i)) return `${pressed.indexOf(i) + 1}번째`
          return phase === 'done' && same ? '못 침' : ''
        }}
      />
    </GameFrame>
  )
}
