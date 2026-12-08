import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import { BottomCTA } from '@toss/tds-mobile'
import { useTapGuard } from '../app/useTapGuard'
import { PIECES, drawPieces } from '../domain/pieces'
import type { Piece } from '../domain/pieces'
import type { GameDefinition } from '../games/types'
import { playAnimal } from '../platform/sound'
import { Lines } from '../components/Lines'
import './screens.css'

const DEFAULT_MIN_PLAYERS = 2
const DEFAULT_MAX_PLAYERS = 10

interface Props {
  game: GameDefinition
  initialCount: number
  onCountChosen: (count: number) => void
  onStart: (order: Piece[]) => void
}

function MinusIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5 12h14" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  )
}

function PlusIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5 12h14M12 5v14" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  )
}

function CheckIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function PrepareScreen({ game, initialCount, onCountChosen, onStart }: Props) {
  const MIN_PLAYERS = game.minPlayers ?? DEFAULT_MIN_PLAYERS
  const MAX_PLAYERS = Math.max(MIN_PLAYERS, game.maxPlayers ?? DEFAULT_MAX_PLAYERS)
  // 동물을 고르는 동안 게임 화면 코드를 미리 받아 둔다(시작할 때 기다리지 않게)
  useEffect(() => {
    void game.Component?.preload?.()
  }, [game])
  // 저장된 인원이 이 게임의 범위 밖이면 가장 가까운 값을 보여 준다(저장값은 사용자가 직접 바꾸기 전까지 그대로 둔다).
  const [count, setCount] = useState(() => Math.min(MAX_PLAYERS, Math.max(MIN_PLAYERS, initialCount)))
  const [adjusted, setAdjusted] = useState(false)
  const saveCount = () => {
    if (adjusted || count === initialCount) onCountChosen(count)
  }
  // 동물 10마리를 한 번 섞어 두고 앞에서부터 인원수만큼 보여 준다(인원을 바꿔도 이미 보이던 동물은 그대로).
  const [pool] = useState<Piece[]>(() => drawPieces(PIECES.length))
  const [picked, setPicked] = useState<Piece[]>([]) // 고른 순서 = 게임 차례
  const guard = useTapGuard()
  const auto = game.pieceMode === 'auto'
  const pieces = pool.slice(0, count)

  const changeCount = (next: number) => {
    setAdjusted(true)
    setCount(next)
    // 줄어서 화면에서 사라진 동물은 선택에서도 뺀다
    const visible = new Set(pool.slice(0, next).map((p) => p.id))
    setPicked((cur) => cur.filter((p) => visible.has(p.id)))
  }

  const done = picked.length >= pieces.length

  return (
    <div className="sc-page">
      <h1 className="sc-title">{game.title}</h1>
      <p className="sc-rule">
        <Lines text={game.rule} plain />
      </p>

      <div className="sc-row">
        <span className="sc-row-label">인원</span>
        <div className="sc-stepper">
          <button
            type="button"
            className="sc-step"
            aria-label="인원 줄이기"
            disabled={count <= MIN_PLAYERS}
            onClick={() => changeCount(Math.max(MIN_PLAYERS, count - 1))}
          >
            <MinusIcon />
          </button>
          <span className="sc-count" data-testid="player-count" aria-live="polite">
            {count}명
          </span>
          <button
            type="button"
            className="sc-step"
            aria-label="인원 늘리기"
            disabled={count >= MAX_PLAYERS}
            onClick={() => changeCount(Math.min(MAX_PLAYERS, count + 1))}
          >
            <PlusIcon />
          </button>
        </div>
      </div>

      {auto ? (
        <>
          <p className="sc-auto-note">손가락을 올린 순서대로 차례 결정</p>
          <BottomCTA
            fixed
            onClick={guard(() => {
              saveCount()
              onStart(drawPieces(count))
            })}
          >
            게임 시작
          </BottomCTA>
        </>
      ) : (
        <>
          <div className="sc-pick-head">
            <p className="sc-pick-guide" role="status">
              {done ? '선택 완료' : `${picked.length + 1}번째 사람 동물 선택`}
            </p>
            {picked.length > 0 && (
              <button type="button" className="sc-reset" onClick={() => setPicked([])}>
                다시 선택
              </button>
            )}
          </div>

          <div className="sc-pieces">
            {pieces.map((p) => {
              const turn = picked.findIndex((q) => q.id === p.id)
              const taken = turn >= 0
              return (
                <button
                  key={p.id}
                  type="button"
                  className={`sc-pick${taken ? ' sc-pick-taken' : ''}`}
                  style={{ '--pc': p.color } as CSSProperties}
                  data-testid="piece-card"
                  data-silent
                  data-piece-id={p.id}
                  aria-pressed={taken}
                  disabled={taken}
                  onClick={() => {
                    if (taken) return
                    playAnimal(p.id)
                    setPicked((cur) => (cur.some((q) => q.id === p.id) ? cur : [...cur, p]))
                  }}
                >
                  <span className="sc-pick-emoji">{p.emoji}</span>
                  <span className="sc-pick-name">
                    {p.colorName} {p.animalName}
                  </span>
                  {taken && (
                    <span className="sc-pick-badge">
                      <CheckIcon />
                      {turn + 1}번
                    </span>
                  )}
                </button>
              )
            })}
          </div>

          {done && (
            <BottomCTA
              fixed
              onClick={guard(() => {
                saveCount()
                onStart(picked)
              })}
            >
              게임 시작
            </BottomCTA>
          )}
        </>
      )}
    </div>
  )
}
