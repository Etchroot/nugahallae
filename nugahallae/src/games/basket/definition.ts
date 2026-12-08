import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'basket',
  icon: '🧺',
  title: '바구니에 공 넣기',
  summary: '가장 적게 넣으면 벌칙',
  rule: '공을 뒤로 당겼다 놓아 던지기. 한 사람당 세 번, 바구니 위치는 같음. 가장 적게 넣으면 벌칙.',
  category: '감각',
  minPlayers: 2,
  Component: lazyGame(() => import('./BasketGame').then((m) => ({ default: m.BasketGame }))),
}

export default definition
