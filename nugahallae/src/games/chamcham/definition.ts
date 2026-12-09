import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'chamcham',
  icon: '👈',
  title: '참참참',
  summary: '폰과 다른 쪽 보기',
  rule: '좌우 중 한쪽을 고르면 폰도 한쪽 보기. 같은 쪽을 세 번 보면 끝. 가장 적게 피하면 벌칙.',
  category: '운',
  Component: lazyGame(() => import('./ChamchamGame').then((m) => ({ default: m.ChamchamGame }))),
}

export default definition
