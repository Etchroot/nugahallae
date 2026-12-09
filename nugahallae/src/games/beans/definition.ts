import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'beans',
  icon: '🫘',
  title: '콩 옮기기',
  summary: '콩을 하나씩 끌어 그릇에 담기',
  rule: '접시의 콩을 하나씩 끌어 그릇에 담기. 10초 안에 12개, 다 담으면 빠른 순. 가장 적게 담으면 벌칙.',
  category: '순발력',
  Component: lazyGame(() => import('./BeansGame').then((m) => ({ default: m.BeansGame }))),
}

export default definition
