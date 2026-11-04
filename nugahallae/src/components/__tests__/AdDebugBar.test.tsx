import { expect, test, vi } from 'vitest'
import { render, screen } from '@testing-library/react'

vi.mock('@apps-in-toss/web-framework', () => ({
  TossAds: {
    initialize: Object.assign(vi.fn(), { isSupported: () => true }),
    attachBanner: Object.assign(vi.fn(), { isSupported: () => true }),
  },
}))

import { AdDebugBar } from '../AdDebugBar'

test('확인용 빌드가 아니면 아무것도 그리지 않는다', () => {
  vi.stubEnv('VITE_AD_DEBUG', '')
  const { container } = render(<AdDebugBar />)
  expect(container).toBeEmptyDOMElement()
})

test('확인용 빌드에서는 광고 상태를 글자로 보여 준다', () => {
  vi.stubEnv('VITE_AD_DEBUG', '1')
  render(<AdDebugBar />)
  expect(screen.getByTestId('ad-debug')).toHaveTextContent('광고 확인용: 광고 준비 전')
})
