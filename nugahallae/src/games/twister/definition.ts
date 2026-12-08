import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'twister',
  icon: '🌀',
  title: '잰말놀이',
  summary: '틀리거나 느리면 벌칙',
  rule: '문장을 빠르고 정확하게 소리 내어 읽기. 틀리면 벌칙. 모두 맞히면 가장 느린 사람이 벌칙.',
  category: '말하기',
  minPlayers: 2,
  Component: lazyGame(() => import('./TwisterGame').then((m) => ({ default: m.TwisterGame }))),
}

export default definition
