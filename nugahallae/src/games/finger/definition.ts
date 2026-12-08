import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'finger',
  icon: '🖐️',
  title: '손가락 룰렛',
  summary: '손가락 올리고 찍히면 벌칙',
  rule: '모두 화면에 손가락 올리기. 손가락을 떼면 다시 시작. 빛에 찍히면 벌칙.',
  category: '운',
  badge: 'NEW',
  pieceMode: 'auto',
  order: 12,
  Component: lazyGame(() => import('./FingerGame').then((m) => ({ default: m.FingerGame }))),
}

export default definition
