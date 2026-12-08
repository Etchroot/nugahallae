import { useState } from 'react'
import type { GameProps } from '../types'
import { defaultRng } from '../../domain/rng'
import type { Rng } from '../../domain/rng'
import { playSfx } from '../../platform/sound'
import { GameFrame } from '../shared/GameFrame'
import { NextButton } from '../shared/NextButton'
import { RankList } from '../shared/RankList'
import { useRecordFinish } from '../shared/useRecordFinish'
import { useScreenGuard } from '../shared/useScreenGuard'
import { STICKS, THROWS, makeRecord, recordText, throwYut, whyText } from './logic'
import type { YutRecord, YutThrow } from './logic'
import './yut.css'

const RULE = '세 번 던져 합이 가장 낮으면 벌칙'
const IDLE = Array.from({ length: STICKS }, () => false)

export function YutGame({
  order,
  onFinish,
  rng = defaultRng,
  now = () => performance.now(),
}: GameProps & { rng?: Rng; now?: () => number }) {
  const [idx, setIdx] = useState(0)
  const [throws, setThrows] = useState<YutThrow[]>([])
  const [records, setRecords] = useState<YutRecord[]>([])
  const { guard } = useScreenGuard(now)

  const { ranked, overlay, finish } = useRecordFinish<YutRecord>({
    onFinish,
    rng,
    score: (r) => r.total,
    worse: 'lower',
    why: whyText,
  })

  const done = throws.length >= THROWS
  const isLast = idx + 1 >= order.length

  const toss = () => {
    if (done) return
    const all = [...throws, throwYut(rng)]
    playSfx('stopClick')
    if (all.length >= THROWS) playSfx('record')
    setThrows(all)
  }

  const next = () => {
    if (!done) return
    const all = [...records, makeRecord(order[idx], throws)]
    if (isLast) {
      finish(all)
      return
    }
    setRecords(all)
    setIdx(idx + 1)
    setThrows([])
  }

  if (ranked) {
    return (
      <GameFrame rule={RULE} overlay={overlay}>
        <RankList rows={ranked.map((r) => ({ piece: r.piece, text: recordText(r) }))} />
      </GameFrame>
    )
  }

  const last = throws.length > 0 ? throws[throws.length - 1] : null
  const total = throws.reduce((sum, t) => sum + t.score, 0)

  return (
    <GameFrame
      rule={RULE}
      turn={order[idx]}
      footer={
        done ? (
          <NextButton key="next" last={isLast} onNext={guard(next)} />
        ) : (
          <button key="toss" type="button" className="rg-btn" onClick={guard(toss)}>
            던지기 ({throws.length + 1}/{THROWS})
          </button>
        )
      }
    >
      <div
        className="yut-sticks"
        role="img"
        aria-label={last ? `뒤집힌 윷가락 ${last.sticks.filter(Boolean).length}개` : '윷가락 4개'}
      >
        {(last ? last.sticks : IDLE).map((flat, i) => (
          <div
            key={`${throws.length}-${i}`}
            data-testid="yut-stick"
            data-face={flat ? 'flat' : 'round'}
            className={'yut-stick' + (flat ? ' yut-flat' : '') + (last ? ' yut-toss' : '')}
          >
            {flat ? null : (
              <>
                <i />
                <i />
                <i />
              </>
            )}
          </div>
        ))}
      </div>
      <div className="rg-big" data-testid="yut-result">
        {last ? `${last.name} ${last.score}점` : ' '}
      </div>
      <div className="rg-note">
        {last ? `${throws.map((t) => t.name).join(' · ')} · 합 ${total}점` : '버튼 눌러 윷 던지기'}
      </div>
    </GameFrame>
  )
}
