import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'balance',
  icon: '⚖️',
  title: '균형 잡기',
  summary: '막대 위 공 떨어뜨리지 않기',
  rule: '좌우 버튼을 눌러 막대 기울이기. 바람은 모두 같음. 공을 가장 빨리 떨어뜨리면 벌칙.',
  category: '감각',
  Component: lazyGame(() => import('./BalanceGame').then((m) => ({ default: m.BalanceGame }))),
}

export default definition
