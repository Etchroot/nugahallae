import { expect, test, vi } from 'vitest'
import { render, screen } from '@testing-library/react'

const attachBannerFn = vi.hoisted(() => Object.assign(vi.fn(), { isSupported: () => true }))
vi.mock('@apps-in-toss/web-framework', () => ({
  TossAds: { initialize: Object.assign(vi.fn(), { isSupported: () => true }), attachBanner: attachBannerFn },
}))

import { AdProbe } from '../AdProbe'
import { PROBE_CASES } from '../adProbeCases'

test('원인 찾기 빌드는 옵션이 다른 배너를 각각 붙이고 테스트 ID만 쓴다', async () => {
  vi.useFakeTimers()
  attachBannerFn.mockReturnValue({ destroy: vi.fn() })
  render(<AdProbe />)
  await vi.advanceTimersByTimeAsync(2500)
  expect(attachBannerFn).toHaveBeenCalledTimes(PROBE_CASES.length)
  for (const call of attachBannerFn.mock.calls) {
    expect(String(call[0])).toMatch(/^ait-ad-test-/)
  }
  expect(screen.getByTestId('ad-probe')).toHaveTextContent('A. 옵션 없음')
  vi.useRealTimers()
})
