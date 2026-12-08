import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'charades',
  icon: '🤸',
  title: '몸으로 말해요',
  summary: '말없이 몸짓으로 설명하기',
  rule: '차례인 사람만 폰 보고 몸짓으로 설명. 맞히면 정답, 어려우면 넘기기. 30초 동안 가장 적게 맞히면 벌칙.',
  category: '말하기',
  Component: lazyGame(() => import('./CharadesGame').then((m) => ({ default: m.CharadesGame }))),
}

export default definition
