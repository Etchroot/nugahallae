import type { Piece } from '../../domain/pieces'
import { TurnLabel } from './TurnLabel'

/**
 * 몰래 고르는 게임에서 폰을 넘겨받는 화면: "○○에게 폰 넘기기" + 준비 버튼.
 * GameFrame의 children 자리에 넣고, onReady는 useScreenGuard의 guard로 감싸서 넘긴다.
 */
export function PassGate({ piece, onReady, note = '다른 사람은 화면 보지 않기' }: { piece: Piece; onReady: () => void; note?: string }) {
  return (
    <>
      <TurnLabel piece={piece} suffix="에게 폰 넘기기" />
      <p className="rg-note">{note}</p>
      <button type="button" className="rg-btn" data-click onClick={onReady}>
        준비 완료
      </button>
    </>
  )
}
