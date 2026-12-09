import { useEffect, useState } from 'react'
import { BottomCTA, Button } from '@toss/tds-mobile'
import type { Piece } from '../domain/pieces'
import { getResultDetail } from '../games/shared/resultDetail'
import { haptic } from '../platform/sdk'
import { playResult } from '../platform/sound'
import './screens.css'

interface Props {
  loser: Piece
  onAgain: () => void
  onOtherGame: () => void
}

// 대부분의 게임은 끝나는 순간 벌칙자가 정해지므로, 결과는 기다림 없이 바로 보여 준다.
export function ResultScreen({ loser, onAgain, onOtherGame }: Props) {
  // 게임이 남긴 벌칙 이유와 기록 순위(있을 때만)
  const [detail] = useState(getResultDetail)
  const rows = detail.rows ?? []

  useEffect(() => {
    void haptic('success')
    playResult(loser.id)
  }, [loser.id])

  return (
    <div className={`rs-root${rows.length > 0 ? ' rs-with-rows' : ''}`}>
      <div className="rs-tile" style={{ background: loser.color }} aria-hidden="true">
        <span className="rs-emoji">{loser.emoji}</span>
      </div>
      <p className="rs-sub">벌칙 확정</p>
      <div className="rs-loser">
        {loser.colorName} {loser.animalName}
      </div>
      {detail.reason && <p className="rs-reason">{detail.reason}</p>}
      {rows.length > 0 && (
        <ol className="rs-rank" aria-label="기록 순위">
          {rows.map((r, i) => (
            <li key={r.piece.id} className={r.piece.id === loser.id ? 'rs-rank-lose' : undefined}>
              <span className="rs-rank-no">{i + 1}</span>
              <span className="rs-rank-name">
                {r.piece.emoji} {r.piece.colorName} {r.piece.animalName}
              </span>
              <b>{r.text}</b>
            </li>
          ))}
        </ol>
      )}
      <BottomCTA.Double
        fixed
        leftButton={
          <Button color="dark" variant="weak" display="full" onClick={onOtherGame}>
            다른 게임
          </Button>
        }
        rightButton={
          <Button display="full" onClick={onAgain}>
            한 판 더
          </Button>
        }
      />
    </div>
  )
}
