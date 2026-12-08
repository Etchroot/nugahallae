import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'sum10',
  icon: '🔟',
  title: '합이 10',
  summary: '합이 10인 짝 모두 찾기',
  rule: '두 숫자의 합이 10이면 사라짐. 10이 아니면 1초 추가. 가장 오래 걸리면 벌칙.',
  category: '두뇌',
  Component: lazyGame(() => import('./Sum10Game').then((m) => ({ default: m.Sum10Game }))),
}

export default definition
