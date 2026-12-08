import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'wordchain',
  icon: '🔗',
  title: '끝말잇기',
  summary: '끝 글자로 시작하는 낱말 입력',
  rule: '끝 글자로 시작하는 낱말 입력. 제한 시간은 12초. 시간 초과나 없는 말이면 벌칙.',
  category: '말하기',
  Component: lazyGame(() => import('./WordChainGame').then((m) => ({ default: m.WordChainGame }))),
}

export default definition
