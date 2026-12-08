import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'jumprope',
  icon: '🪢',
  title: '단체 줄넘기',
  summary: '줄이 올 때 맞춰 뛰기',
  rule: '줄이 바닥을 지날 때 자기 칸 누르기. 줄은 바퀴마다 조금씩 빨라짐. 처음 걸리면 벌칙.',
  category: '순발력',
  maxPlayers: 6,
  Component: lazyGame(() => import('./JumpRopeGame').then((m) => ({ default: m.JumpRopeGame }))),
}

export default definition
