import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'coin',
  icon: '🪙',
  title: '동전 던지기',
  summary: '끝까지 남으면 벌칙',
  rule: '남은 사람이 차례로 동전 던지기. 뒷면이 나온 사람만 남아 다시 던지기. 끝까지 혼자 남으면 벌칙.',
  category: '운',
  Component: lazyGame(() => import('./CoinGame').then((m) => ({ default: m.CoinGame }))),
}

export default definition
