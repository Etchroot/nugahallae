import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'fivesec',
  icon: '⏳',
  title: '5초 안에 말하기',
  summary: '5초 안에 세 가지 말하기',
  rule: '주제에 맞는 세 가지를 5초 안에 말하기. 실패하면 표시 하나. 표시 2개를 먼저 받으면 벌칙.',
  category: '말하기',
  Component: lazyGame(() => import('./FiveSecGame').then((m) => ({ default: m.FiveSecGame }))),
}

export default definition
