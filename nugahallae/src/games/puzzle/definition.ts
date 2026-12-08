import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'puzzle',
  icon: '🧩',
  title: '숫자 퍼즐',
  summary: '칸을 밀어 1부터 8까지 맞추기',
  rule: '빈칸 옆 숫자를 눌러 빈칸으로 옮기기. 1부터 8까지 차례로 놓으면 끝. 가장 오래 걸리면 벌칙.',
  category: '두뇌',
  Component: lazyGame(() => import('./PuzzleGame').then((m) => ({ default: m.PuzzleGame }))),
}

export default definition
