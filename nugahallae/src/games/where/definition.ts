import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'where',
  icon: '🐾',
  title: '어디에 있을까',
  summary: '화살표 따라간 마지막 칸 찾기',
  rule: '점을 화살표대로 머릿속에서 옮기기. 마지막에 도착한 칸 누르기. 틀리면 3초 추가, 가장 느리면 벌칙.',
  category: '두뇌',
  Component: lazyGame(() => import('./WhereGame').then((m) => ({ default: m.WhereGame }))),
}

export default definition
