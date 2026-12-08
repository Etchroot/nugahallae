import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'eyetest',
  icon: '👓',
  title: '시력 검사',
  summary: '고리의 트인 쪽 맞히기',
  rule: '고리의 트인 방향 고르기. 맞히면 고리가 작아지고 틀리면 끝. 통과 단계가 가장 적으면 벌칙.',
  category: '감각',
  Component: lazyGame(() => import('./EyetestGame').then((m) => ({ default: m.EyetestGame }))),
}

export default definition
