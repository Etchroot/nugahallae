import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'towel',
  icon: '🧣',
  title: '수건 돌리기',
  summary: '내 뒤에 수건 놓이면 누르기',
  rule: '내 뒤에 수건이 놓이면 내 칸 누르기. 늦거나 잘못 누르면 벌칙.',
  category: '눈치',
  minPlayers: 3,
  maxPlayers: 8,
  Component: lazyGame(() => import('./TowelGame').then((m) => ({ default: m.TowelGame }))),
}

export default definition
