import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'tap',
  icon: '👆',
  title: '연타 대결',
  summary: '5초 연타, 가장 적으면 벌칙',
  rule: '버튼 누르면 3·2·1 뒤 시작. 5초 동안 연타하기. 가장 적게 누르면 벌칙.',
  category: '순발력',
  order: 11,
  Component: lazyGame(() => import('./TapGame').then((m) => ({ default: m.TapGame }))),
}

export default definition
