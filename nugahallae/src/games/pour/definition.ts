import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'pour',
  icon: '🥛',
  title: '잔 채우기',
  summary: '꾹 눌러 붓기, 넘치면 벌칙',
  rule: '차례대로 잔에 물 붓기. 한 방울이라도 부어야 넘기기 가능. 넘치게 하면 벌칙.',
  category: '눈치',
  order: 2,
  Component: lazyGame(() => import('./PourGame').then((m) => ({ default: m.PourGame }))),
}

export default definition
