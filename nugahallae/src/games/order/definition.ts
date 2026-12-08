import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'order',
  icon: '🔢',
  title: '1부터 16까지',
  summary: '순서대로 빨리 누르기',
  rule: '1부터 16까지 순서대로 빨리 누르기. 틀리면 1초 추가. 가장 느리면 벌칙.',
  category: '순발력',
  order: 16,
  Component: lazyGame(() => import('./OrderGame').then((m) => ({ default: m.OrderGame }))),
}

export default definition
