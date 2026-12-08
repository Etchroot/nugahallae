import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'timer',
  icon: '⏱️',
  title: '타이머 멈추기',
  summary: '목표 시간에서 가장 멀면 벌칙',
  rule: '목표 시간에 맞춰 멈추기. 1.5초 뒤 숫자 가림. 목표에서 가장 멀면 벌칙.',
  category: '감각',
  order: 9,
  Component: lazyGame(() => import('./TimerGame').then((m) => ({ default: m.TimerGame }))),
}

export default definition
