import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'chamcham',
  icon: '👈',
  title: '참참참',
  summary: '폰과 같은 쪽을 보면 끝',
  rule: '좌우 중 한쪽을 고르면 폰도 한쪽 보기. 다른 쪽이면 피함, 같은 쪽이면 끝. 가장 적게 피하면 벌칙.',
  category: '운',
  Component: lazyGame(() => import('./ChamchamGame').then((m) => ({ default: m.ChamchamGame }))),
}

export default definition
