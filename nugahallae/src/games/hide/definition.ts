import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'hide',
  icon: '🚪',
  title: '숨바꼭질',
  summary: '숨을 곳 고르고 술래 피하기',
  rule: '한 사람씩 몰래 숨을 곳 고르기. 같은 곳에 여럿이 숨기 가능. 술래가 처음 찾은 사람이 벌칙.',
  category: '눈치',
  Component: lazyGame(() => import('./HideGame').then((m) => ({ default: m.HideGame }))),
}

export default definition
