import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'runaway',
  icon: '💨',
  title: '도망가는 버튼',
  summary: '달아나는 버튼 다섯 번 누르기',
  rule: '버튼이 잠깐 멈췄다가 달아남. 달아나기 전에 다섯 번 누르기. 가장 오래 걸리면 벌칙.',
  category: '순발력',
  Component: lazyGame(() => import('./RunawayGame').then((m) => ({ default: m.RunawayGame }))),
}

export default definition
