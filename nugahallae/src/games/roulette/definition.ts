import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'roulette',
  icon: '🎡',
  title: '돌림판',
  summary: '끝까지 남으면 벌칙',
  rule: '차례대로 돌림판 돌리기. 화살표가 가리킨 동물은 통과. 끝까지 남으면 벌칙.',
  category: '운',
  badge: '인기',
  order: 1,
  Component: lazyGame(() => import('./RouletteGame').then((m) => ({ default: m.RouletteGame }))),
}

export default definition
