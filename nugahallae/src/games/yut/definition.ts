import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'yut',
  icon: '🎋',
  title: '윷 던지기',
  summary: '합이 가장 낮으면 벌칙',
  rule: '한 사람씩 윷 세 번 던지기. 도 1, 개 2, 걸 3, 윷 4, 모 5점. 합이 가장 낮으면 벌칙.',
  category: '운',
  Component: lazyGame(() => import('./YutGame').then((m) => ({ default: m.YutGame }))),
}

export default definition
