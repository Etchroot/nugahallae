import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'dodge',
  icon: '☄️',
  title: '운석 피하기',
  summary: '좌우로 피하며 오래 버티기',
  rule: '동물을 좌우로 끌어 돌 피하기. 돌은 점점 많아지고 빨라짐. 가장 빨리 맞으면 벌칙.',
  category: '순발력',
  Component: lazyGame(() => import('./DodgeGame').then((m) => ({ default: m.DodgeGame }))),
}

export default definition
