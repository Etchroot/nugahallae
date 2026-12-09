import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'topicbomb',
  icon: '💬',
  title: '주제 말하기 폭탄',
  summary: '주제 말하고 폭탄 넘기기',
  rule: '주제에 맞는 말 하고 폭탄 넘기기. 이미 나온 말이면 다시 말하기. 터질 때 들고 있으면 벌칙.',
  category: '말하기',
  minPlayers: 2,
  Component: lazyGame(() => import('./TopicBombGame').then((m) => ({ default: m.TopicBombGame }))),
}

export default definition
