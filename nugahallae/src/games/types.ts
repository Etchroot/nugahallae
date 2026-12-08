import type { ComponentType } from 'react'
import type { Piece } from '../domain/pieces'

export interface GameProps {
  order: Piece[]
  onFinish: (loser: Piece) => void
}

/** 홈 화면 분류 */
export type GameCategory = '운' | '순발력' | '감각' | '두뇌' | '눈치' | '말하기'

export const GAME_CATEGORIES: readonly GameCategory[] = ['운', '순발력', '감각', '두뇌', '눈치', '말하기']

export interface GameDefinition {
  id: string
  icon: string
  title: string
  summary: string
  rule: string
  /** 홈 화면 분류 칩 */
  category?: GameCategory
  /** (쓰지 않음) 예전 홈 카드 아이콘 배경색 */
  tint?: string
  badge?: '인기' | 'NEW'
  /** 홈 목록 순서: 작은 수가 먼저. 없으면 뒤쪽에 id 알파벳순 */
  order?: number
  /** 준비 화면 인원 범위. 기본 2~10명 */
  minPlayers?: number
  maxPlayers?: number
  /** 'auto'면 준비 화면에서 말 고르기를 건너뛰고 말을 무작위로 배정한다 (기본 'pick') */
  pieceMode?: 'pick' | 'auto'
  /** 게임 화면. lazyGame으로 감싸면 고를 때만 내려받는다(preload로 미리 받을 수 있음) */
  Component: ComponentType<GameProps> & { preload?: () => unknown }
}
