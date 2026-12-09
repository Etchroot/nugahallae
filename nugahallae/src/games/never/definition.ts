import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'never',
  icon: '✋',
  title: '나는 해본 적 없다',
  summary: '손가락 5개 먼저 접으면 벌칙',
  rule: '해 본 일이면 자기 칸 눌러 손가락 접기. 잘못 누르면 다시 눌러 취소. 5개를 먼저 다 접으면 벌칙.',
  category: '말하기',
  Component: lazyGame(() => import('./NeverGame').then((m) => ({ default: m.NeverGame }))),
}

export default definition
