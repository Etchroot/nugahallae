import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'crossing',
  icon: '🚗',
  title: '길 건너기',
  summary: '차를 피해 한 칸씩 건너기',
  rule: '누를 때마다 한 칸 앞으로. 차에 닿으면 맨 아래에서 다시 시작. 가장 오래 걸리면 벌칙.',
  category: '순발력',
  Component: lazyGame(() => import('./CrossingGame').then((m) => ({ default: m.CrossingGame }))),
}

export default definition
