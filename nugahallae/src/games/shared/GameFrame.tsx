import type { ReactNode } from 'react'
import type { Piece } from '../../domain/pieces'
import { splitSentences } from '../../domain/text'
import { TurnLabel } from './TurnLabel'
import './record.css'

interface Props {
  /** 맨 위 규칙 띠: 20자 안팎으로 짧게. 문장이 둘이면 문장마다 줄이 바뀐다 */
  rule: string
  /** 지금 차례인 동물. 동시형처럼 차례가 없으면 생략 */
  turn?: Piece | null
  /** 차례 문구 뒷말(기본 '차례') */
  turnSuffix?: string
  /** 차례 대신 보여 줄 안내 문구(예: '모두 자기 칸에 손가락을 올려요') */
  guide?: ReactNode
  /** 가운데 무대 */
  children: ReactNode
  /** 아래 버튼 자리(rg-btn 버튼이나 NextButton). 없으면 자리만 비워 둔다 */
  footer?: ReactNode
  /** 알림 카드 문구(useLoseFinish·useRecordFinish의 overlay) */
  overlay?: string | null
}

/** 새 게임이 공통으로 쓰는 화면 틀: 규칙 띠 → 차례 → 무대 → 아래 버튼. */
export function GameFrame({ rule, turn, turnSuffix, guide, children, footer, overlay }: Props) {
  return (
    <div className="rg-root">
      <div className="rg-bar">{splitSentences(rule)
          .map((line) => line.replace(/\.$/, ''))
          .join('\n')}</div>
      {turn ? <TurnLabel piece={turn} suffix={turnSuffix} /> : null}
      {guide ? <div className="rg-turn">{guide}</div> : null}
      <div className="rg-stage">
        {children}
        {overlay ? (
          <div className="rg-overlay" role="status">
            {overlay}
          </div>
        ) : null}
      </div>
      <div className="rg-after">{footer}</div>
    </div>
  )
}
