import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'tunnel',
  icon: '🚇',
  title: '터널 속 자동차',
  summary: '차가 나올 순간에 맞춰 누르기',
  rule: '터널에서 차가 나올 순간에 누르기. 세 번의 시간 차이를 더하기. 합이 가장 크면 벌칙.',
  category: '감각',
  Component: lazyGame(() => import('./TunnelGame').then((m) => ({ default: m.TunnelGame }))),
}

export default definition
