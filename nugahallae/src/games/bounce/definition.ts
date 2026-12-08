import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'bounce',
  icon: '🏓',
  title: '튕기는 공',
  summary: '공이 떨어질 칸 맞히기',
  rule: '벽에 튕긴 공이 떨어질 칸 고르기. 문제는 다섯 개. 가장 적게 맞히면 벌칙, 같으면 느린 사람.',
  category: '감각',
  Component: lazyGame(() => import('./BounceGame').then((m) => ({ default: m.BounceGame }))),
}

export default definition
