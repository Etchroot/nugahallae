import { useSyncExternalStore } from 'react'
import { getAdDebugInfo, getAdStatus, isAdDebug, subscribeAdStatus } from '../platform/ads'

// 확인용 빌드(AD_TEST=1)에서만 보인다: 토스 앱에서 QR로 볼 때 광고가 왜 안 나오는지 글자로 알려 준다.
export function AdDebugBar() {
  const status = useSyncExternalStore(subscribeAdStatus, getAdStatus)
  if (!isAdDebug()) return null
  return (
    <div className="ad-debug" data-silent data-testid="ad-debug">
      광고 확인용: {status}
      <div>{getAdDebugInfo()}</div>
    </div>
  )
}
