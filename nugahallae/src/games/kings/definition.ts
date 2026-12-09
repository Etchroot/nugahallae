import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'kings',
  icon: '👑',
  title: '왕 뽑기',
  summary: '마지막 왕을 뽑으면 벌칙',
  rule: '카드 16장 중 왕 카드는 4장. 한 장씩 뽑아 카드에 적힌 대로 하기. 네 번째 왕을 뽑으면 벌칙.',
  category: '운',
  minPlayers: 2,
  Component: lazyGame(() => import('./KingsGame').then((m) => ({ default: m.KingsGame }))),
}

export default definition
