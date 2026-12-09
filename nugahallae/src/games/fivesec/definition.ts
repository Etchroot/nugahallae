import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'fivesec',
  icon: '⏳',
  title: '5초 안에 말하기',
  summary: '5초 안에 세 가지 말하기',
  rule: '시작을 누르면 주제 공개. 5초 안에 세 가지 말하기. 실패 2번이 먼저 되면 벌칙.',
  category: '말하기',
  Component: lazyGame(() => import('./FiveSecGame').then((m) => ({ default: m.FiveSecGame }))),
}

export default definition
