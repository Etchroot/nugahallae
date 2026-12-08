import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'sequence',
  icon: '🚦',
  title: '순서 기억',
  summary: '깜빡인 순서대로 누르기',
  rule: '칸이 깜빡인 순서대로 누르기. 맞히면 하나씩 길어지고 틀리면 끝. 가장 짧게 통과하면 벌칙.',
  category: '두뇌',
  Component: lazyGame(() => import('./SequenceGame').then((m) => ({ default: m.SequenceGame }))),
}

export default definition
