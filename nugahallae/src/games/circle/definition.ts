import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'circle',
  icon: '⭕',
  title: '동그라미 그리기',
  summary: '한 번에 가장 둥글게 그리기',
  rule: '손가락을 떼지 않고 동그라미 그리기. 둥글수록 높은 점수. 점수가 가장 낮으면 벌칙.',
  category: '감각',
  Component: lazyGame(() => import('./CircleGame').then((m) => ({ default: m.CircleGame }))),
}

export default definition
