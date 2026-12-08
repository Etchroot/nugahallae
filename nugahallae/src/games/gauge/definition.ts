import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'gauge',
  icon: '🎯',
  title: '게이지 멈추기',
  summary: '정중앙에서 가장 멀면 벌칙',
  rule: '오가는 막대를 정중앙에서 멈추기. 속도는 모두 같음. 중앙에서 가장 멀면 벌칙.',
  category: '감각',
  order: 14,
  Component: lazyGame(() => import('./GaugeGame').then((m) => ({ default: m.GaugeGame }))),
}

export default definition
