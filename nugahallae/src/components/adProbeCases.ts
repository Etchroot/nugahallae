import type { TossAdsAttachBannerOptions } from '@apps-in-toss/web-framework'

export interface Case {
  label: string
  adGroupId: string
  options?: TossAdsAttachBannerOptions
  delayMs?: number
}

const LIST_ID = 'ait-ad-test-banner-id'
const FEED_ID = 'ait-ad-test-native-image-id'

// 광고가 왜 비는지 가르기 위해 옵션을 달리한 배너를 한 화면에 놓는다(원인 찾기 빌드 전용, 테스트 ID만 쓴다).
export const PROBE_CASES: Case[] = [
  { label: 'A. 옵션 없음(기본값) · 리스트형 ID', adGroupId: LIST_ID },
  { label: 'B. 지금 앱 옵션(light·blackAndWhite·expanded)', adGroupId: LIST_ID, options: { theme: 'light', tone: 'blackAndWhite', variant: 'expanded' } },
  { label: 'C. card 형태', adGroupId: LIST_ID, options: { variant: 'card' } },
  { label: 'D. 2초 늦게 부착 · 기본값', adGroupId: LIST_ID, delayMs: 2000 },
  { label: 'E. 피드형 ID · 기본값', adGroupId: FEED_ID },
]
