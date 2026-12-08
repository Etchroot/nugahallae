import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'curling',
  icon: '🥌',
  title: '돌 밀기',
  summary: '과녁 한가운데에 돌 세우기',
  rule: '돌을 위로 밀어 과녁에 세우기. 두 번 중 가까운 기록 사용. 과녁에서 가장 멀면 벌칙.',
  category: '감각',
  Component: lazyGame(() => import('./CurlingGame').then((m) => ({ default: m.CurlingGame }))),
}

export default definition
