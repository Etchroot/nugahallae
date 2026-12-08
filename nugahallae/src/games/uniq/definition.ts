import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'uniq',
  icon: '🙈',
  title: '숫자 눈치',
  summary: '혼자 고른 가장 작은 수가 벌칙',
  rule: '한 사람씩 몰래 1~5 중 하나 선택. 겹친 수는 통과. 혼자 고른 가장 작은 수가 벌칙.',
  category: '눈치',
  minPlayers: 3,
  Component: lazyGame(() => import('./UniqGame').then((m) => ({ default: m.UniqGame }))),
}

export default definition
