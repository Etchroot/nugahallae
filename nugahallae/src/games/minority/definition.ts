import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'minority',
  icon: '🪧',
  title: '소수결',
  summary: '적은 쪽에 혼자 남으면 벌칙',
  rule: '둘 중 하나를 몰래 선택. 적은 쪽만 남아 다음 판 진행. 혼자 남으면 벌칙, 둘이면 카드 뽑기.',
  category: '눈치',
  minPlayers: 3,
  Component: lazyGame(() => import('./MinorityGame').then((m) => ({ default: m.MinorityGame }))),
}

export default definition
