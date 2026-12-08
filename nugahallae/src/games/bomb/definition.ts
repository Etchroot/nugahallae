import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'bomb',
  icon: '💣',
  title: '폭탄 돌리기',
  summary: '손에서 터지면 벌칙',
  rule: '불을 붙이면 폭탄 돌리기 시작. 7번 연타하면 다음 사람에게 넘어감. 손에서 터지면 벌칙.',
  category: '순발력',
  order: 5,
  Component: lazyGame(() => import('./BombGame').then((m) => ({ default: m.BombGame }))),
}

export default definition
