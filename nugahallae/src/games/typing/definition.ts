import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'typing',
  icon: '⌨️',
  title: '빨리 따라 쓰기',
  summary: '보이는 문장을 그대로 입력',
  rule: '보이는 문장을 띄어쓰기까지 똑같이 입력. 첫 글자부터 40초 안에 쓰기. 가장 느리면 벌칙.',
  category: '순발력',
  Component: lazyGame(() => import('./TypingGame').then((m) => ({ default: m.TypingGame }))),
}

export default definition
