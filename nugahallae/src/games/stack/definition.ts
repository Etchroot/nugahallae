import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'stack',
  icon: '🏗️',
  title: '높이 쌓기',
  summary: '오가는 블록 맞춰 쌓기',
  rule: '오가는 블록을 눌러 아래 블록 위에 놓기. 어긋난 만큼 좁아지고 안 겹치면 끝. 가장 적게 쌓으면 벌칙.',
  category: '감각',
  Component: lazyGame(() => import('./StackGame').then((m) => ({ default: m.StackGame }))),
}

export default definition
