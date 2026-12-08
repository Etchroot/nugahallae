import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'dots',
  icon: '🔵',
  title: '몇 개일까',
  summary: '잠깐 보인 점의 개수 맞히기',
  rule: '점이 잠깐 보였다가 사라짐. 몇 개였는지 숫자로 확정. 세 문제 오차 합이 가장 크면 벌칙.',
  category: '감각',
  Component: lazyGame(() => import('./DotsGame').then((m) => ({ default: m.DotsGame }))),
}

export default definition
