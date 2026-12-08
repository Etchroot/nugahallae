import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'updown',
  icon: '🔢',
  title: '숫자 폭탄',
  summary: '폭탄 숫자를 부르면 벌칙',
  rule: '1~100 안에 폭탄 숫자 숨김. 돌아가며 범위 안 숫자 부르기. 폭탄 숫자를 부르면 벌칙.',
  category: '운',
  order: 7,
  Component: lazyGame(() => import('./UpdownGame').then((m) => ({ default: m.UpdownGame }))),
}

export default definition
