import { useEffect, useRef, useState } from 'react'
import type { GameProps } from '../types'
import { defaultRng } from '../../domain/rng'
import type { Rng } from '../../domain/rng'
import { playSfx } from '../../platform/sound'
import { GameFrame } from '../shared/GameFrame'
import { NextButton } from '../shared/NextButton'
import { RankList } from '../shared/RankList'
import { useRecordFinish } from '../shared/useRecordFinish'
import { useScreenGuard } from '../shared/useScreenGuard'
import { MAX_CAUGHT, judge, phoneDir, recordText, whyText } from './logic'
import type { ChamRecord, Dir } from './logic'
import './chamcham.css'

/** 폰이 한쪽을 보고 있다가 다시 정면으로 돌아오는 시간 */
export const LOOK_MS = 600
const RULE = '폰과 같은 쪽 세 번이면 끝. 적게 피하면 벌칙'
const DIR_NAME: Record<Dir, string> = { left: '왼쪽', right: '오른쪽' }

type Phase = 'pick' | 'look' | 'done'

export function ChamchamGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  const [idx, setIdx] = useState(0)
  const [phase, setPhase] = useState<Phase>('pick')
  const [dodges, setDodges] = useState(0)
  const [look, setLook] = useState<Dir | null>(null)
  const [caught, setCaught] = useState(false)
  const [misses, setMisses] = useState(0)
  const [records, setRecords] = useState<ChamRecord[]>([])
  const phaseRef = useRef<Phase>('pick')
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const { guard, prime } = useScreenGuard(now)

  const { ranked, overlay, finish } = useRecordFinish<ChamRecord>({
    onFinish,
    rng,
    score: (r) => r.dodges,
    worse: 'lower',
    why: whyText,
  })

  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current)
    },
    [],
  )

  const setP = (p: Phase) => {
    phaseRef.current = p
    setPhase(p)
  }

  const choose = (mine: Dir) => {
    if (phaseRef.current !== 'pick') return
    const phone = phoneDir(rng)
    const result = judge(dodges, misses, mine, phone)
    setLook(phone)
    setDodges(result.dodges)
    setCaught(result.caught)
    setMisses(result.misses)
    if (result.over) {
      playSfx(result.caught ? 'buzz' : 'success')
      prime()
      setP('done')
      return
    }
    playSfx(result.caught ? 'buzz' : 'pop')
    setP('look')
    timer.current = setTimeout(() => {
      timer.current = null
      setLook(null)
      setCaught(false)
      setP('pick')
    }, LOOK_MS)
  }

  const isLast = idx + 1 >= order.length

  const next = () => {
    if (phaseRef.current !== 'done') return
    const all = [...records, { piece: order[idx], dodges }]
    if (isLast) {
      finish(all)
      return
    }
    setRecords(all)
    setIdx(idx + 1)
    setDodges(0)
    setLook(null)
    setCaught(false)
    setMisses(0)
    setP('pick')
  }

  if (ranked) {
    return (
      <GameFrame rule={RULE} overlay={overlay}>
        <RankList rows={ranked.map((r) => ({ piece: r.piece, text: recordText(r) }))} />
      </GameFrame>
    )
  }

  let note = '왼쪽이나 오른쪽 선택'
  if (phase === 'done') note = caught ? `같은 쪽 세 번. ${dodges}번 피함` : `${dodges}번 모두 피함`
  else if (look) note = caught ? `같은 쪽 · 남은 기회 ${MAX_CAUGHT - misses}번` : `피함 · ${dodges}번째`
  else if (dodges > 0 || misses > 0) note = `${dodges}번 피함. 다시 선택`

  return (
    <GameFrame
      rule={RULE}
      turn={order[idx]}
      footer={phase === 'done' ? <NextButton key="next" last={isLast} onNext={guard(next)} /> : null}
    >
      <div
        className={'chamcham-face' + (look ? ` chamcham-${look}` : '') + (look && caught ? ' chamcham-caught' : '')}
        data-testid="chamcham-face"
        role="img"
        aria-label={look ? `폰이 ${DIR_NAME[look]}을 봐요` : '폰이 정면을 봐요'}
      >
        <span className="chamcham-eye" />
        <span className="chamcham-eye" />
      </div>
      <div className="rg-note" role="status">
        {note}
      </div>
      <div className="rg-choices">
        {(['left', 'right'] as const).map((d) => (
          <button key={d} type="button" className="rg-choice" disabled={phase !== 'pick'} onClick={guard(() => choose(d))}>
            {DIR_NAME[d]}
          </button>
        ))}
      </div>
      <div className="rg-note">
        피함 {dodges} · 같은 쪽 {misses}/{MAX_CAUGHT}
      </div>
    </GameFrame>
  )
}
