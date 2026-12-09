import { useRef, useState } from 'react'
import type { GameProps } from '../types'
import { defaultRng } from '../../domain/rng'
import type { Rng } from '../../domain/rng'
import { playSfx } from '../../platform/sound'
import { PlayerTiles } from '../shared/PlayerTiles'
import { useScreenGuard } from '../shared/useScreenGuard'
import { useLoseFinish } from '../shared/useLoseFinish'
import { TIE_SUFFIX } from '../shared/useRecordFinish'
import { draw, foldFinger, initFingers, newDeck, unfoldFinger, zeroed } from './logic'
import type { Deck } from './logic'
import '../shared/record.css'
import './never.css'

const RULE = '해 본 사람만 누르기\n손가락 5개 먼저 접으면 벌칙'

export function NeverGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  const n = order.length
  const [first] = useState(() => draw(newDeck(rng), rng))
  const [sentence, setSentence] = useState(first.sentence)
  const [round, setRound] = useState(1)
  const [fingers, setFingers] = useState<number[]>(() => initFingers(n))
  const [folded, setFolded] = useState<number[]>([])
  const deckRef = useRef<Deck>(first.deck)
  const fingersRef = useRef(fingers)
  const foldedRef = useRef<number[]>([])
  const { overlay, lose, done, isDone } = useLoseFinish(onFinish)
  const { guard } = useScreenGuard(now)

  // 누르면 접고, 같은 라운드에 다시 누르면 편다(잘못 누른 것 취소)
  const onTileDown = (index: number) => {
    if (isDone()) return
    const wasFolded = foldedRef.current.includes(index)
    fingersRef.current = wasFolded
      ? unfoldFinger(fingersRef.current, index)
      : foldFinger(fingersRef.current, index)
    playSfx('never.fold', { pitch: 0.8 + 0.05 * fingersRef.current[index] })
    foldedRef.current = wasFolded
      ? foldedRef.current.filter((i) => i !== index)
      : [...foldedRef.current, index]
    setFingers(fingersRef.current)
    setFolded(foldedRef.current)
  }

  // 판정은 라운드를 넘길 때 한다: 그 라운드에 0이 된 사람 모두가 대상이고, 여럿이면 그중 무작위
  const next = () => {
    if (isDone()) return
    const zeros = zeroed(fingersRef.current)
    if (zeros.length > 0) {
      const loser = zeros[Math.min(zeros.length - 1, Math.floor(rng() * zeros.length))]
      lose(order[loser], `손가락 다 접음${zeros.length > 1 ? TIE_SUFFIX : ''}`)
      return
    }
    const r = draw(deckRef.current, rng)
    deckRef.current = r.deck
    playSfx('cardFlip')
    foldedRef.current = []
    setFolded([])
    setSentence(r.sentence)
    setRound((k) => k + 1)
  }
  const anyZero = zeroed(fingers).length > 0

  return (
    <div className="rg-root">
      <div className="rg-bar">{RULE}</div>
      <div className="nv-field">
        <div className="nv-round" data-testid="never-round">
          라운드 {round}
        </div>
        <p className="nv-sentence" data-testid="never-sentence">
          {sentence}
        </p>
        <PlayerTiles
          order={order}
          now={now}
          onTileDown={onTileDown}
          disabled={() => done}
          renderStatus={(i) => (
            <>
              <span aria-hidden="true">✋ ×{fingers[i]}</span>
              <span className="nv-sr">남은 손가락 {fingers[i]}</span>
              {folded.includes(i) && <span className="nv-done"> 접음</span>}
            </>
          )}
        />
        {overlay && (
          <div className="rg-overlay" role="status">
            {overlay}
          </div>
        )}
      </div>
      <div className="rg-after">
        <button
          type="button"
          className={'rg-btn' + (done ? ' nv-off' : '')}
          aria-disabled={done}
          onClick={guard(next)}
        >
          {anyZero ? '결과 보기' : '다음 문장'}
          <svg
            aria-hidden="true"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ marginLeft: 6, verticalAlign: '-3px' }}
          >
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </button>
      </div>
    </div>
  )
}
