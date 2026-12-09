import { useEffect, useRef, useState } from 'react'
import type { Piece } from '../../domain/pieces'
import { pieceLabel } from '../../domain/pieces'
import { haptic } from '../../platform/sdk'
import { playSfx } from '../../platform/sound'
import type { SfxName } from '../../platform/sound'
import { setResultReason } from './resultDetail'
import { END_EFFECT_MS } from './timing'

/**
 * 차례형·동시형 게임의 마무리: lose(벌칙자, 이유) → 알림 카드 + 진동 + 효과음 → END_EFFECT_MS 뒤 onFinish 1회.
 * 두 번 불러도 처음 한 번만 처리하고, 언마운트하면 타이머를 정리한다.
 * overlay는 GameFrame의 overlay에 그대로 넘긴다. done이 true면 더 이상 입력을 받지 않는다.
 */
export function useLoseFinish(onFinish: (loser: Piece) => void) {
  const [overlay, setOverlay] = useState<string | null>(null)
  const doneRef = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const onFinishRef = useRef(onFinish)
  onFinishRef.current = onFinish

  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current)
    },
    [],
  )

  const lose = (loser: Piece, why: string, sfx: SfxName | null = 'loseSting') => {
    if (doneRef.current) return
    doneRef.current = true
    void haptic('error')
    if (sfx) playSfx(sfx)
    setResultReason(why)
    setOverlay(`${pieceLabel(loser)}\n${why}`)
    timer.current = setTimeout(() => onFinishRef.current(loser), END_EFFECT_MS)
  }

  return { overlay, lose, done: overlay !== null, isDone: () => doneRef.current }
}
