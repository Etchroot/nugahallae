import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'draw',
  icon: '🖍️',
  title: '그림 퀴즈',
  summary: '그림만 보고 낱말 맞히기',
  rule: '차례인 사람만 제시어 보고 그리기. 나머지는 말로 맞히기, 모른 척 금지. 가장 오래 걸리면 벌칙.',
  category: '말하기',
  Component: lazyGame(() => import('./DrawGame').then((m) => ({ default: m.DrawGame }))),
}

export default definition
