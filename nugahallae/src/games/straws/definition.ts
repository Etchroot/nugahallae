import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'straws',
  icon: '🥢',
  title: '제비뽑기',
  summary: '짧은 막대 뽑으면 벌칙',
  rule: '막대는 사람 수만큼. 차례대로 하나씩 뽑기. 짧은 막대를 뽑으면 벌칙.',
  category: '운',
  minPlayers: 2,
  Component: lazyGame(() => import('./StrawsGame').then((m) => ({ default: m.StrawsGame }))),
}

export default definition
