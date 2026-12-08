import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'catch',
  icon: '🍎',
  title: '과일 받기',
  summary: '과일은 받고 돌은 피하기',
  rule: '바구니를 끌어 15초 동안 과일 받기. 과일은 +1점, 돌은 -1점. 점수가 가장 낮으면 벌칙.',
  category: '순발력',
  Component: lazyGame(() => import('./CatchGame').then((m) => ({ default: m.CatchGame }))),
}

export default definition
