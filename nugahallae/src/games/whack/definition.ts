import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'whack',
  icon: '🔨',
  title: '두더지 잡기',
  summary: '가장 적게 잡으면 벌칙',
  rule: '10초 동안 두더지 눌러 잡기. 빈 구멍을 누르면 1마리 감점. 가장 적게 잡으면 벌칙.',
  category: '순발력',
  Component: lazyGame(() => import('./WhackGame').then((m) => ({ default: m.WhackGame }))),
}

export default definition
