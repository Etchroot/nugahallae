import { useState } from 'react'
import { probeFullscreen } from '../platform/ads'

const CASES = [
  { label: '전면형', adGroupId: 'ait-ad-test-interstitial-id' },
  { label: '리워드', adGroupId: 'ait-ad-test-rewarded-id' },
]

// 전면·리워드 테스트 광고가 이 환경에서 되는지 보는 확인 전용 화면(테스트 ID만 쓰고, 한 번에 하나씩만 불러온다).
export function AdFullscreenProbe() {
  const [lines, setLines] = useState<Record<string, string>>({})
  const set = (id: string) => (text: string) => setLines((cur) => ({ ...cur, [id]: text }))

  return (
    <div className="ad-probe" data-silent data-testid="ad-fs-probe">
      <div className="ad-probe-label">전면·리워드 광고 확인(테스트 ID, 한 번에 하나씩)</div>
      {CASES.map((c) => (
        <div key={c.adGroupId} className="ad-probe-slot">
          <div className="ad-probe-label">
            {c.label} → {lines[c.adGroupId] ?? '대기'}
          </div>
          <div className="ad-fs-buttons">
            <button type="button" onClick={() => probeFullscreen(c.adGroupId, 'load', set(c.adGroupId))}>
              {c.label} 불러오기
            </button>
            <button type="button" onClick={() => probeFullscreen(c.adGroupId, 'show', set(c.adGroupId))}>
              {c.label} 보기
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}
