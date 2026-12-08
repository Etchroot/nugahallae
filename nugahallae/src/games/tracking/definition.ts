import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'tracking',
  icon: '🐝',
  title: '졸졸 따라가기',
  summary: '움직이는 표적에서 손 떼지 않기',
  rule: '움직이는 표적을 10초 동안 따라가기. 표적 위 시간이 가장 짧으면 벌칙.',
  category: '감각',
  Component: lazyGame(() => import('./TrackingGame').then((m) => ({ default: m.TrackingGame }))),
}

export default definition
