import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'halve',
  icon: '🍰',
  title: '딱 반으로 자르기',
  summary: '선을 그어 똑같이 둘로 나누기',
  rule: '선을 한 번 그어 도형을 둘로 나누기. 모두 같은 도형. 반반에서 가장 벗어나면 벌칙.',
  category: '감각',
  Component: lazyGame(() => import('./HalveGame').then((m) => ({ default: m.HalveGame }))),
}

export default definition
