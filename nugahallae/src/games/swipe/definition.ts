import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'swipe',
  icon: '🧭',
  title: '방향 밀기',
  summary: '파랑은 그대로, 빨강은 반대로',
  rule: '파랑은 그대로, 빨강은 반대로 밀기. 12문제, 틀리면 1초 추가. 가장 오래 걸리면 벌칙.',
  category: '순발력',
  Component: lazyGame(() => import('./SwipeGame').then((m) => ({ default: m.SwipeGame }))),
}

export default definition
