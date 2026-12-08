import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'snap',
  icon: '👋',
  title: '같은 그림 치기',
  summary: '같은 그림이면 빨리 치기',
  rule: '두 카드가 같은 그림이면 자기 칸 치기. 다른 그림에 치면 바로 벌칙. 가장 늦게 치면 벌칙.',
  category: '순발력',
  minPlayers: 2,
  maxPlayers: 6,
  Component: lazyGame(() => import('./SnapGame').then((m) => ({ default: m.SnapGame }))),
}

export default definition
