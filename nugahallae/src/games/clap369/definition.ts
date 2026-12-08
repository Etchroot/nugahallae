import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'clap369',
  icon: '👏',
  title: '369 짝',
  summary: '짝 타이밍을 놓치면 벌칙',
  rule: '숫자가 하나씩 올라감. 3·6·9는 개수만큼 짝, 아니면 넘기기. 틀리거나 늦으면 벌칙.',
  category: '두뇌',
  minPlayers: 2,
  Component: lazyGame(() => import('./Clap369Game').then((m) => ({ default: m.Clap369Game }))),
}

export default definition
