import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'lasttouch',
  icon: '☝️',
  title: '마지막 터치',
  summary: '가장 늦게 누르면 벌칙',
  rule: '신호가 뜨면 자기 칸 빨리 누르기. 신호 전에 누르면 바로 벌칙. 가장 늦게 누르면 벌칙.',
  category: '순발력',
  minPlayers: 3,
  Component: lazyGame(() => import('./LastTouchGame').then((m) => ({ default: m.LastTouchGame }))),
}

export default definition
