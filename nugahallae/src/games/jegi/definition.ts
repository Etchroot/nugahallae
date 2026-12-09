import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'jegi',
  icon: '🪶',
  title: '제기차기',
  summary: '떨어질 때 맞춰 차기',
  rule: '제기가 파란 구간에 오면 눌러 차기. 구간 밖에서 차거나 떨어지면 끝. 가장 적게 차면 벌칙.',
  category: '순발력',
  Component: lazyGame(() => import('./JegiGame').then((m) => ({ default: m.JegiGame }))),
}

export default definition
