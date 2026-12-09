import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'ruler',
  icon: '📏',
  title: '감으로 길이 그리기',
  summary: '감으로 길이 맞춰 긋기',
  rule: '제시된 길이만큼 가로선 긋기. 화면의 1cm 막대가 기준. 가장 많이 틀리면 벌칙.',
  category: '감각',
  order: 15,
  Component: lazyGame(() => import('./RulerGame').then((m) => ({ default: m.RulerGame }))),
}

export default definition
