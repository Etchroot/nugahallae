import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'sheep',
  icon: '🐑',
  title: '양 세기',
  summary: '울타리 넘은 양 세기',
  rule: '울타리를 넘은 양 세기. 되돌아간 양은 제외. 가장 많이 틀리면 벌칙.',
  category: '감각',
  Component: lazyGame(() => import('./SheepGame').then((m) => ({ default: m.SheepGame }))),
}

export default definition
