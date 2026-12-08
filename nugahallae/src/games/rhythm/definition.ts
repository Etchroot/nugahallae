import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'rhythm',
  icon: '🥁',
  title: '박자 맞추기',
  summary: '들은 박자 그대로 치기',
  rule: '원이 소리와 함께 네 번 번쩍임. 같은 박자로 원 네 번 누르기. 가장 많이 어긋나면 벌칙.',
  category: '감각',
  Component: lazyGame(() => import('./RhythmGame').then((m) => ({ default: m.RhythmGame }))),
}

export default definition
