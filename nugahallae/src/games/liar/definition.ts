import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'liar',
  icon: '🤥',
  title: '라이어 게임',
  summary: '투표로 라이어 찾기',
  rule: '한 명만 제시어를 모르는 라이어. 설명을 듣고 투표로 라이어 찾기. 찾으면 라이어, 못 찾으면 지목된 사람 벌칙.',
  category: '말하기',
  minPlayers: 3,
  Component: lazyGame(() => import('./LiarGame').then((m) => ({ default: m.LiarGame }))),
}

export default definition
