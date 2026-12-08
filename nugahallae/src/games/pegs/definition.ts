import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'pegs',
  icon: '📍',
  title: '공 떨어뜨리기',
  summary: '점수 합이 낮으면 벌칙',
  rule: '일곱 자리 중 하나를 눌러 공 떨어뜨리기. 공이 떨어진 칸의 점수 얻기. 두 번의 합이 가장 낮으면 벌칙.',
  category: '운',
  Component: lazyGame(() => import('./PegsGame').then((m) => ({ default: m.PegsGame }))),
}

export default definition
