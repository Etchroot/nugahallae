import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'wires',
  icon: '✂️',
  title: '전선 자르기',
  summary: '틀린 전선을 자르면 펑',
  rule: '차례마다 시간 안에 전선 하나 자르기. 틀린 전선은 하나. 자르거나 시간이 다 되면 벌칙.',
  category: '운',
  minPlayers: 2,
  Component: lazyGame(() => import('./WiresGame').then((m) => ({ default: m.WiresGame }))),
}

export default definition
