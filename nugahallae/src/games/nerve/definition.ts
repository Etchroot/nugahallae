import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'nerve',
  icon: '🫣',
  title: '배짱 겨루기',
  summary: '터지기 전에 손 떼기',
  rule: '모두 자기 칸을 꾹 누르면 숫자 상승. 손 뗀 순간의 숫자가 점수, 터지면 0점. 점수가 가장 낮으면 벌칙.',
  category: '눈치',
  maxPlayers: 6,
  Component: lazyGame(() => import('./NerveGame').then((m) => ({ default: m.NerveGame }))),
}

export default definition
