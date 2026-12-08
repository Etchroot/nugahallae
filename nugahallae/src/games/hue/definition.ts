import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'hue',
  icon: '🌈',
  title: '색 맞추기',
  summary: '막대를 밀어 같은 색 만들기',
  rule: '무지개 막대를 밀어 목표 색 만들기. 문제는 두 번, 모두 같은 색. 색 차이 합이 가장 크면 벌칙.',
  category: '감각',
  Component: lazyGame(() => import('./HueGame').then((m) => ({ default: m.HueGame }))),
}

export default definition
