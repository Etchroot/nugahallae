import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'math',
  icon: '➕',
  title: '암산 대결',
  summary: '다섯 문제 느리게 풀면 벌칙',
  rule: '암산 다섯 문제를 숫자판으로 풀기. 틀리면 2초 추가. 가장 오래 걸리면 벌칙.',
  category: '두뇌',
  Component: lazyGame(() => import('./MathGame').then((m) => ({ default: m.MathGame }))),
}

export default definition
