import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'mugunghwa',
  icon: '🌺',
  title: '무궁화 꽃이 피었습니다',
  summary: '술래가 돌아보면 멈추기',
  rule: '술래가 뒤돌았을 때 눌러 한 칸씩 가기. 돌아볼 때 누르면 세 칸 뒤로. 마지막까지 못 도착하면 벌칙.',
  category: '눈치',
  maxPlayers: 6,
  Component: lazyGame(() => import('./MugunghwaGame').then((m) => ({ default: m.MugunghwaGame }))),
}

export default definition
