import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'grid',
  icon: '🟦',
  title: '칸 기억',
  summary: '색칠된 칸을 외워 다시 칠하기',
  rule: '색칠된 칸을 잠깐 보여 주고 지움. 기억나는 칸을 눌러 다시 칠하기. 틀린 칸이 가장 많으면 벌칙.',
  category: '두뇌',
  Component: lazyGame(() => import('./GridGame').then((m) => ({ default: m.GridGame }))),
}

export default definition
