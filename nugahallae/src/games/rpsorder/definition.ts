import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'rpsorder',
  icon: '✊',
  title: '이겨라 져라',
  summary: '지시에 맞는 손 고르기',
  rule: '나온 손을 보고 지시에 맞는 손 고르기. 열 문제, 틀리면 3초 추가. 가장 오래 걸리면 벌칙.',
  category: '두뇌',
  Component: lazyGame(() => import('./RpsorderGame').then((m) => ({ default: m.RpsorderGame }))),
}

export default definition
