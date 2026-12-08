import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'croc',
  icon: '🐊',
  title: '악어 이빨',
  summary: '아픈 이빨 누르면 벌칙',
  rule: '돌아가며 악어 이빨 하나씩 누르기. 숨은 아픈 이빨은 하나. 물리면 벌칙.',
  category: '운',
  order: 4,
  Component: lazyGame(() => import('./CrocGame').then((m) => ({ default: m.CrocGame }))),
}

export default definition
