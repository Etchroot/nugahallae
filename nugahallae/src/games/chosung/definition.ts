import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'chosung',
  icon: '💭',
  title: '초성 말하기',
  summary: '초성에 맞는 낱말 말하기',
  rule: '초성에 맞는 두 글자 낱말 말하기. 이미 나온 말 금지, 바퀴마다 1초 단축. 시간 넘기거나 틀리면 벌칙.',
  category: '말하기',
  Component: lazyGame(() => import('./ChosungGame').then((m) => ({ default: m.ChosungGame }))),
}

export default definition
