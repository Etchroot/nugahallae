import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'treasure',
  icon: '🗺️',
  title: '보물 찾기',
  summary: '원이 커지는 쪽에서 보물 찾기',
  rule: '손가락을 움직여 보물 찾기. 가까울수록 원이 커짐. 가장 오래 걸리면 벌칙.',
  category: '감각',
  Component: lazyGame(() => import('./TreasureGame').then((m) => ({ default: m.TreasureGame }))),
}

export default definition
