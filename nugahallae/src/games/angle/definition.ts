import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'angle',
  icon: '📐',
  title: '각도 맞히기',
  summary: '눈금 없이 각도 맞추기',
  rule: '바늘을 끌어 제시된 각도에 맞추기. 문제는 두 번, 모두 같은 각도. 오차 합이 가장 크면 벌칙.',
  category: '감각',
  Component: lazyGame(() => import('./AngleGame').then((m) => ({ default: m.AngleGame }))),
}

export default definition
