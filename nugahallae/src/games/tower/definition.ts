import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'tower',
  icon: '🧱',
  title: '블록 탑',
  summary: '하나씩 빼다 무너뜨리면 벌칙',
  rule: '돌아가며 블록 하나씩 빼기. 맨 윗줄과 줄의 마지막 블록은 금지. 무너뜨리면 벌칙.',
  category: '감각',
  order: 8,
  Component: lazyGame(() => import('./TowerGame').then((m) => ({ default: m.TowerGame }))),
}

export default definition
