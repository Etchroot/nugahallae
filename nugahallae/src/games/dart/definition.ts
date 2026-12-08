import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'dart',
  icon: '📌',
  title: '다트 던지기',
  summary: '흔들리는 조준점으로 다트 던지기',
  rule: '흔들리는 조준점을 보고 던지기. 세 발 점수 합산. 합이 가장 낮으면 벌칙.',
  category: '감각',
  Component: lazyGame(() => import('./DartGame').then((m) => ({ default: m.DartGame }))),
}

export default definition
