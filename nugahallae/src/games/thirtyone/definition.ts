import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'thirtyone',
  icon: '🧮',
  title: '31 게임',
  summary: '31을 부르면 벌칙',
  rule: '차례대로 숫자 1~3개 이어 부르기. 31을 부르면 벌칙.',
  category: '두뇌',
  minPlayers: 2,
  Component: lazyGame(() => import('./ThirtyOneGame').then((m) => ({ default: m.ThirtyOneGame }))),
}

export default definition
