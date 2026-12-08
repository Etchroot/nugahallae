import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'truthdare',
  icon: '🗣️',
  title: '진실 혹은 미션',
  summary: '걸리면 질문이나 미션 수행',
  rule: '룰렛으로 한 명 정하기. 진실 질문과 미션 중 선택. 걸린 사람이 카드대로 수행.',
  category: '말하기',
  minPlayers: 2,
  Component: lazyGame(() => import('./TruthdareGame').then((m) => ({ default: m.TruthdareGame }))),
}

export default definition
