import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'crank',
  icon: '⚙️',
  title: '태엽 감기',
  summary: '손가락으로 빙글빙글 돌리기',
  rule: '손잡이 둘레를 한 방향으로 돌리기. 처음 움직인 때부터 5초 동안 측정. 가장 적게 감으면 벌칙.',
  category: '순발력',
  Component: lazyGame(() => import('./CrankGame').then((m) => ({ default: m.CrankGame }))),
}

export default definition
