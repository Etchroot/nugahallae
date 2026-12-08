import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'race',
  icon: '🏁',
  title: '동물 달리기',
  summary: '꼴찌로 들어오면 벌칙',
  rule: '출발 누르면 동물들이 달리기. 속도는 계속 바뀜. 꼴찌로 들어오면 벌칙.',
  category: '운',
  Component: lazyGame(() => import('./RaceGame').then((m) => ({ default: m.RaceGame }))),
}

export default definition
