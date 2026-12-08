import type { GameDefinition } from '../types'
import { lazyGame } from '../lazyGame'

const definition: GameDefinition = {
  id: 'chomp',
  icon: '🍫',
  title: '매운 초콜릿',
  summary: '마지막 매운 조각을 먹으면 벌칙',
  rule: '돌아가며 초콜릿 한 칸 고르기. 고른 칸의 오른쪽·아래쪽도 사라짐. 끝에 남는 매운 조각을 먹으면 벌칙.',
  category: '두뇌',
  Component: lazyGame(() => import('./ChompGame').then((m) => ({ default: m.ChompGame }))),
}

export default definition
