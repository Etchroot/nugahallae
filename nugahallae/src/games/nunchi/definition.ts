import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'nunchi',
  icon: '👀',
  title: '눈치 게임',
  summary: '겹치면 벌칙, 마지막도 벌칙',
  rule: '차례 없이 자기 칸 한 번씩 누르기. 동시에 누르면 겹친 사람 중 한 명 벌칙. 끝까지 못 누른 한 명도 벌칙.',
  category: '눈치',
  minPlayers: 3,
  Component: lazyGame(() => import('./NunchiGame').then((m) => ({ default: m.NunchiGame }))),
}

export default definition
