import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'ox',
  icon: '❓',
  title: 'OX 퀴즈',
  summary: '맞으면 O, 틀리면 X',
  rule: '문장이 맞으면 O, 틀리면 X 누르기. 다섯 문제 중 정답이 가장 적으면 벌칙. 같으면 더 느린 사람이 벌칙.',
  category: '두뇌',
  Component: lazyGame(() => import('./OxGame').then((m) => ({ default: m.OxGame }))),
}

export default definition
