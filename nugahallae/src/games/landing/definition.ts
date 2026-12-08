import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'landing',
  icon: '🚀',
  title: '살살 착륙',
  summary: '꾹 눌러 살살 내려앉기',
  rule: '꾹 누르는 동안 속도 줄이기. 연료는 3초 분량. 가장 세게 닿으면 벌칙.',
  category: '감각',
  Component: lazyGame(() => import('./LandingGame').then((m) => ({ default: m.LandingGame }))),
}

export default definition
