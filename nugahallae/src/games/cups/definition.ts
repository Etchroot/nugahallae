import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'cups',
  icon: '🥤',
  title: '컵 섞기',
  summary: '섞이는 컵에서 공 든 컵 찾기',
  rule: '섞인 컵 중 공 든 컵 고르기. 단계가 오를수록 많이, 빨리 섞임. 맞힌 단계가 가장 적으면 벌칙.',
  category: '감각',
  Component: lazyGame(() => import('./CupsGame').then((m) => ({ default: m.CupsGame }))),
}

export default definition
