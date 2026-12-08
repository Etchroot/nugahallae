import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'ladder',
  icon: '🪜',
  title: '사다리 타기',
  summary: '벌칙 칸에 닿으면 벌칙',
  rule: '차례대로 내 동물 선택. 사다리 따라 내려가기. 벌칙 칸에 닿으면 벌칙.',
  category: '운',
  order: 3,
  Component: lazyGame(() => import('./LadderGame').then((m) => ({ default: m.LadderGame }))),
}

export default definition
