import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'oddone',
  icon: '🔍',
  title: '다른 하나 찾기',
  summary: '밝기 다른 네모 빨리 찾기',
  rule: '밝기가 조금 다른 네모 하나 찾기. 갈수록 칸은 늘고 차이는 줄어듦. 여덟 문제에 가장 오래 걸리면 벌칙.',
  category: '두뇌',
  Component: lazyGame(() => import('./OddoneGame').then((m) => ({ default: m.OddoneGame }))),
}

export default definition
