import type { Piece } from '../../domain/pieces'

/** 차례 표시: 동물 색 점 + "주황 여우 차례". suffix로 뒷말을 바꿀 수 있다. */
export function TurnLabel({ piece, suffix = '차례' }: { piece: Piece; suffix?: string }) {
  return (
    <div className="rg-turn" data-testid="turn-label">
      <span className="rg-turn-chip" style={{ background: piece.color }} aria-hidden="true">
        {piece.emoji}
      </span>
      {piece.colorName} {piece.animalName} {suffix}
    </div>
  )
}
