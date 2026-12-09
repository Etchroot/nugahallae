import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'nerve',
  icon: '🫣',
  title: '배짱 겨루기',
  summary: '터지기 전에 손 떼기',
  rule: '모두 자기 칸을 꾹 누르면 숫자 상승. 터질 때 누르고 있으면 벌칙. 모두 떼면 먼저 뗀 사람 벌칙.',
  category: '눈치',
  maxPlayers: 6,
  Component: lazyGame(() => import('./NerveGame').then((m) => ({ default: m.NerveGame }))),
}

export default definition
