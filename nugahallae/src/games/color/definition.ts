import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'color',
  icon: '🎨',
  title: '글자 색 맞히기',
  summary: '글자 말고 색 고르기',
  rule: '글자 뜻이 아닌 글자 색 고르기. 틀리면 1초 추가. 10문제를 가장 느리게 풀면 벌칙.',
  category: '두뇌',
  order: 17,
  Component: lazyGame(() => import('./ColorGame').then((m) => ({ default: m.ColorGame }))),
}

export default definition
