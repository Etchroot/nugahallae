import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'scramble',
  icon: '🔤',
  title: '글자 순서 맞추기',
  summary: '섞인 글자로 낱말 만들기',
  rule: '섞인 글자를 순서대로 눌러 낱말 만들기. 네 문제, 틀리면 1초 추가. 가장 오래 걸리면 벌칙.',
  category: '두뇌',
  Component: lazyGame(() => import('./ScrambleGame').then((m) => ({ default: m.ScrambleGame }))),
}

export default definition
