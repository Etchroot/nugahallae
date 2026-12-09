import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'trace',
  icon: '〰️',
  title: '선 따라 그리기',
  summary: '벽에 닿지 않고 길 따라가기',
  rule: '벽에 닿거나 손을 떼면 끝. 가장 짧게 가면 벌칙. 모두 완주면 가장 느린 사람 벌칙.',
  category: '감각',
  order: 13,
  Component: lazyGame(() => import('./TraceGame').then((m) => ({ default: m.TraceGame }))),
}

export default definition
