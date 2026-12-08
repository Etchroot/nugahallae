import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'sprint',
  icon: '👟',
  title: '100미터 달리기',
  summary: '왼발 오른발 번갈아 누르기',
  rule: '왼발 오른발 번갈아 눌러 100m 달리기. 같은 발을 연달아 누르면 제자리. 가장 늦게 도착하면 벌칙.',
  category: '순발력',
  Component: lazyGame(() => import('./SprintGame').then((m) => ({ default: m.SprintGame }))),
}

export default definition
