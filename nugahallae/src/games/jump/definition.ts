import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'jump',
  icon: '🏃',
  title: '장애물 넘기',
  summary: '눌러서 장애물 뛰어넘기',
  rule: '화면을 눌러 장애물 뛰어넘기. 갈수록 빨라지고 부딪히면 끝. 가장 적게 넘으면 벌칙.',
  category: '순발력',
  Component: lazyGame(() => import('./JumpGame').then((m) => ({ default: m.JumpGame }))),
}

export default definition
