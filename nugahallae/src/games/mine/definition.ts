import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'mine',
  icon: '💥',
  title: '지뢰 밭',
  summary: '숫자 보고 지뢰 피하기',
  rule: '지뢰 세 개를 피해 한 칸씩 열기. 숫자는 주변 여덟 칸의 지뢰 수. 지뢰를 열면 벌칙.',
  category: '운',
  Component: lazyGame(() => import('./MineGame').then((m) => ({ default: m.MineGame }))),
}

export default definition
