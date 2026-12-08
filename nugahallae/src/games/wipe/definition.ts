import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'wipe',
  icon: '🧽',
  title: '창문 닦기',
  summary: '문질러서 얼룩을 다 지우기',
  rule: '창문을 문질러 얼룩 모두 지우기. 30초 안에 못 지우면 남은 칸만큼 추가. 가장 느리면 벌칙.',
  category: '순발력',
  Component: lazyGame(() => import('./WipeGame').then((m) => ({ default: m.WipeGame }))),
}

export default definition
