import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'flags',
  icon: '🚩',
  title: '청기 백기',
  summary: '말 그대로 깃발 올리고 내리기',
  rule: '나온 말 그대로 깃발 올리고 내리기. 하지 말라는 말만 나오면 가만히. 틀리면 1초 추가, 가장 느리면 벌칙.',
  category: '순발력',
  Component: lazyGame(() => import('./FlagsGame').then((m) => ({ default: m.FlagsGame }))),
}

export default definition
