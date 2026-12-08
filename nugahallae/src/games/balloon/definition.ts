import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'balloon',
  icon: '🎈',
  title: '풍선 터뜨리기',
  summary: '내 차례에 터지면 벌칙',
  rule: '차례마다 펌프 1~3번 누르고 넘기기. 풍선은 언제 터질지 모름. 터뜨리면 벌칙.',
  category: '운',
  order: 6,
  Component: lazyGame(() => import('./BalloonGame').then((m) => ({ default: m.BalloonGame }))),
}

export default definition
