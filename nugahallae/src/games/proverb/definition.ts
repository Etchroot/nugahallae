import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'proverb',
  icon: '📜',
  title: '속담 완성하기',
  summary: '속담 뒷부분 고르기',
  rule: '속담 앞부분을 보고 뒷부분 고르기. 틀리면 2초 추가, 다시 고르기. 가장 오래 걸리면 벌칙.',
  category: '두뇌',
  Component: lazyGame(() => import('./ProverbGame').then((m) => ({ default: m.ProverbGame }))),
}

export default definition
