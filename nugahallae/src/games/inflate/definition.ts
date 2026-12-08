import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'inflate',
  icon: '🫧',
  title: '딱 맞게 불기',
  summary: '꾹 눌러 테두리만큼 불기',
  rule: '꾹 누르는 동안 풍선이 커짐. 기회는 한 번, 테두리에서 손 떼기. 테두리와 가장 다르면 벌칙.',
  category: '감각',
  Component: lazyGame(() => import('./InflateGame').then((m) => ({ default: m.InflateGame }))),
}

export default definition
