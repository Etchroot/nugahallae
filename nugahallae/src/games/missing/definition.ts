import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'missing',
  icon: '🫥',
  title: '뭐가 사라졌게',
  summary: '사라진 그림 하나 찾기',
  rule: '그림 여섯 개를 보여 준 뒤 하나 빼기. 사라진 그림을 보기에서 선택. 다섯 문제에 가장 오래 걸리면 벌칙.',
  category: '두뇌',
  Component: lazyGame(() => import('./MissingGame').then((m) => ({ default: m.MissingGame }))),
}

export default definition
