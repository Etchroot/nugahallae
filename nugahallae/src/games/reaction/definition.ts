import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'reaction',
  icon: '⚡',
  title: '반응속도',
  summary: '가장 느리면 벌칙',
  rule: '초록색이 되면 바로 누르기. 빨간색에 누르면 부정출발로 꼴찌 기록. 가장 느리면 벌칙.',
  category: '순발력',
  order: 10,
  Component: lazyGame(() => import('./ReactionGame').then((m) => ({ default: m.ReactionGame }))),
}

export default definition
