import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'shadow',
  icon: '👤',
  title: '그림자 퀴즈',
  summary: '그림자 주인 맞히기',
  rule: '그림자를 보고 보기에서 고르기. 여섯 문제, 틀리면 2초 추가. 가장 오래 걸리면 벌칙.',
  category: '두뇌',
  Component: lazyGame(() => import('./ShadowGame').then((m) => ({ default: m.ShadowGame }))),
}

export default definition
