import { useEffect, useRef, useState } from 'react'
import { getAdGroupId, probeAttach } from '../platform/ads'
import { PROBE_CASES } from './adProbeCases'
import type { Case } from './adProbeCases'

function ProbeSlot({ c }: { c: Case }) {
  const ref = useRef<HTMLDivElement>(null)
  const [text, setText] = useState('대기')

  useEffect(() => {
    const el = ref.current
    if (!el) return
    let off: (() => void) | undefined
    const run = () => {
      off = probeAttach(el, c.adGroupId, c.options, setText)
    }
    const t = setTimeout(run, c.delayMs ?? 0)
    return () => {
      clearTimeout(t)
      off?.()
    }
  }, [c])

  return (
    <div className="ad-probe-slot">
      <div className="ad-probe-label">
        {c.label} → {text}
      </div>
      <div ref={ref} className="ad-probe-box" />
    </div>
  )
}

export function AdProbe() {
  return (
    <div className="ad-probe" data-silent data-testid="ad-probe">
      <div className="ad-probe-label">광고 원인 찾기(앱 ID: {getAdGroupId()})</div>
      {PROBE_CASES.map((c) => (
        <ProbeSlot key={c.label} c={c} />
      ))}
    </div>
  )
}
