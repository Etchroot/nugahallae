import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'pairs',
  icon: '🎴',
  title: '짝 맞추기',
  summary: '짝을 가장 적게 찾으면 벌칙',
  rule: '돌아가며 카드 두 장씩 뒤집기. 같은 그림이면 한 쌍 얻고 한 번 더. 가장 적게 찾으면 벌칙.',
  category: '두뇌',
  // 쌍이 8개뿐이라 사람이 많으면 0쌍 동점이 무작위로 갈린다. 6명까지만
  maxPlayers: 6,
  Component: lazyGame(() => import('./PairsGame').then((m) => ({ default: m.PairsGame }))),
}

export default definition
