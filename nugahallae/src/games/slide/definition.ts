import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'slide',
  icon: '🧊',
  title: '미끄럼 미로',
  summary: '밀어서 출구에 멈추기',
  rule: '판을 밀면 벽까지 미끄러짐. 출구 칸에 딱 멈추면 도착. 가장 오래 걸리면 벌칙.',
  category: '두뇌',
  Component: lazyGame(() => import('./SlideGame').then((m) => ({ default: m.SlideGame }))),
}

export default definition
