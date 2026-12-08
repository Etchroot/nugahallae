import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'image',
  icon: '🫵',
  title: '이미지 게임',
  summary: '가장 많이 지목되면 벌칙',
  rule: '질문에 어울리는 사람을 몰래 고르기. 자기 자신은 선택 불가. 가장 많이 지목되면 벌칙.',
  category: '눈치',
  minPlayers: 3,
  Component: lazyGame(() => import('./ImageGame').then((m) => ({ default: m.ImageGame }))),
}

export default definition
