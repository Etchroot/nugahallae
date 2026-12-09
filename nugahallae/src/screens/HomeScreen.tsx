import { useEffect, useState } from 'react'
import { GAMES, findGame } from '../games/registry'
import { GAME_CATEGORIES } from '../games/types'
import type { GameCategory, GameDefinition } from '../games/types'
import { isSoundEnabled, loadSound, playClick, setSoundEnabled } from '../platform/sound'
import './screens.css'

interface Props {
  onPickGame: (gameId: string) => void
  /** 최근 한 게임 id(최신순). 검색 중에는 보이지 않는다 */
  recent?: string[]
}

function SearchIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="2" />
      <path d="M16 16l4.5 4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

function ClearIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" fill="currentColor" />
      <path d="M9 9l6 6M15 9l-6 6" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

function SoundIcon({ on }: { on: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" />
      {on ? (
        <>
          <path d="M15.5 9a4.2 4.2 0 010 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <path d="M18 6.5a8 8 0 010 11" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </>
      ) : (
        <path d="M16 9.5l5 5M21 9.5l-5 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      )}
    </svg>
  )
}

function ChevronIcon() {
  return (
    <svg className="hm-chev" width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M7.5 4.5 13 10l-5.5 5.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function GameCard({ g, testId, onPick }: { g: GameDefinition; testId: string; onPick: (id: string) => void }) {
  return (
    <button type="button" className="hm-card" data-testid={testId} onClick={() => onPick(g.id)}>
      <span className="hm-ico" aria-hidden="true">
        {g.icon}
      </span>
      <span className="hm-text">
        <span className="hm-name">
          {g.title}
          {g.badge && (
            <span className={`hm-badge ${g.badge === 'NEW' ? 'hm-badge-new' : 'hm-badge-hot'}`}>{g.badge}</span>
          )}
        </span>
        <span className="hm-desc">{g.summary}</span>
      </span>
      <ChevronIcon />
    </button>
  )
}

type Filter = '전체' | GameCategory
const FILTERS: readonly Filter[] = ['전체', ...GAME_CATEGORIES]

export function HomeScreen({ onPickGame, recent = [] }: Props) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('전체')
  const [soundOn, setSoundOn] = useState(isSoundEnabled)
  useEffect(() => {
    let alive = true
    void loadSound().then((on) => {
      if (alive) setSoundOn(on)
    })
    return () => {
      alive = false
    }
  }, [])
  const q = query.trim().toLowerCase()
  // 검색어가 있으면 분류와 상관없이 전체에서 찾는다
  const shown = q
    ? GAMES.filter((g) => (g.title + ' ' + g.summary).toLowerCase().includes(q))
    : filter === '전체'
      ? GAMES
      : GAMES.filter((g) => g.category === filter)
  const recentGames =
    q || filter !== '전체'
      ? []
      : recent
          .map((id) => findGame(id))
          .filter((g) => g !== undefined)
          .slice(0, 2)

  return (
    <div className="hm-page">
      <header className="hm-head">
        <div className="hm-top">
          <h1 className="hm-title">누가할래</h1>
          <button
            type="button"
            className="hm-sound"
            aria-label={soundOn ? '소리 끄기' : '소리 켜기'}
            aria-pressed={soundOn}
            onClick={() => {
              const next = !soundOn
              setSoundEnabled(next)
              setSoundOn(next)
              if (next) playClick()
            }}
          >
            <SoundIcon on={soundOn} />
          </button>
        </div>
        <p className="hm-copy">폰 하나로 벌칙자 정하기</p>
        <label className="hm-search">
          <SearchIcon />
          <input
            className="hm-input"
            type="text"
            inputMode="search"
            enterKeyHint="search"
            value={query}
            placeholder="게임 이름 검색"
            aria-label="게임 검색"
            onChange={(e) => setQuery(e.target.value)}
          />
          {query && (
            <button type="button" className="hm-clear" aria-label="검색어 지우기" onClick={() => setQuery('')}>
              <ClearIcon />
            </button>
          )}
        </label>
      </header>

      {!q && (
        <div className="hm-chips" role="group" aria-label="게임 분류">
          {FILTERS.map((f) => (
            <button key={f} type="button" className="hm-chip" aria-pressed={filter === f} onClick={(e) => {
                setFilter(f)
                // 내려가 있던 목록을 칩 바로 아래(목록 맨 위)로 올린다
                const chips = e.currentTarget.parentElement
                const scroller = chips?.closest('.app-body')
                if (chips && scroller && scroller.scrollTop > chips.offsetTop) scroller.scrollTop = chips.offsetTop
              }}>
              {f}
            </button>
          ))}
        </div>
      )}

      <section className="hm-body">
        {recentGames.length > 0 && (
          <>
            <div className="hm-sec">
              <h2>최근 한 게임</h2>
            </div>
            <ul className="hm-list hm-recent">
              {recentGames.map((g) => (
                <li key={g.id}>
                  <GameCard g={g} testId="recent-card" onPick={onPickGame} />
                </li>
              ))}
            </ul>
          </>
        )}
        <div className="hm-sec">
          <h2>게임 목록</h2>
          <span>{shown.length}개</span>
        </div>
        {shown.length === 0 ? (
          <p className="hm-empty" role="status">
            {q ? `'${query.trim()}' 검색 결과 없음` : '해당 분류 게임 없음'}
          </p>
        ) : (
          <ul className="hm-list">
            {shown.map((g) => (
              <li key={g.id}>
                <GameCard g={g} testId="game-card" onPick={onPickGame} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
