import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'never',
  icon: '✋',
  title: '나는 해본 적 없다',
  summary: '손가락 5개 먼저 접으면 벌칙',
  rule: '문장 속 일을 해 봤으면 자기 칸 누르기. 누를 때마다 손가락 하나 접기. 5개를 먼저 다 접으면 벌칙.',
  category: '말하기',
  Component: lazyGame(() => import('./NeverGame').then((m) => ({ default: m.NeverGame }))),
}

export default definition
