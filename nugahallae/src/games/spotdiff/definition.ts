import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'spotdiff',
  icon: '🔎',
  title: '틀린 그림 찾기',
  summary: '다른 곳 세 군데 찾기',
  rule: '다른 칸 세 곳을 아래 판에서 누르기. 틀리면 1초 추가. 가장 오래 걸리면 벌칙.',
  category: '두뇌',
  Component: lazyGame(() => import('./SpotdiffGame').then((m) => ({ default: m.SpotdiffGame }))),
}

export default definition
