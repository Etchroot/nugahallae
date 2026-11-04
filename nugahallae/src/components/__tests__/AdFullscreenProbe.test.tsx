import { expect, test, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'

const { load, show } = vi.hoisted(() => ({
  load: Object.assign(vi.fn(), { isSupported: vi.fn(() => true) }),
  show: Object.assign(vi.fn(), { isSupported: () => true }),
}))
vi.mock('@apps-in-toss/web-framework', () => ({
  TossAds: {},
  loadFullScreenAd: load,
  showFullScreenAd: show,
}))

import { AdFullscreenProbe } from '../AdFullscreenProbe'

test('전면형은 테스트 ID로 불러오고, 이벤트를 글자로 보여 준다', () => {
  load.mockImplementation((p: { onEvent: (e: { type: string }) => void }) => p.onEvent({ type: 'loaded' }))
  render(<AdFullscreenProbe />)
  fireEvent.click(screen.getByText('전면형 불러오기'))
  expect(load.mock.calls[0][0].options.adGroupId).toBe('ait-ad-test-interstitial-id')
  expect(screen.getByTestId('ad-fs-probe')).toHaveTextContent('불러오기 이벤트: loaded')
})

test('리워드는 리워드 테스트 ID로 보여 준다', () => {
  show.mockImplementation((p: { onEvent: (e: { type: string }) => void }) => p.onEvent({ type: 'show' }))
  render(<AdFullscreenProbe />)
  fireEvent.click(screen.getByText('리워드 보기'))
  expect(show.mock.calls[0][0].options.adGroupId).toBe('ait-ad-test-rewarded-id')
  expect(screen.getByTestId('ad-fs-probe')).toHaveTextContent('보여주기 이벤트: show')
})

test('불러오기가 지원되지 않으면 이유를 글자로 알린다', () => {
  load.isSupported.mockReturnValueOnce(false)
  render(<AdFullscreenProbe />)
  fireEvent.click(screen.getByText('전면형 불러오기'))
  expect(screen.getByTestId('ad-fs-probe')).toHaveTextContent('불러오기 미지원')
})
