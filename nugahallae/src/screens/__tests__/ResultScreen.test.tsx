import { test, expect, vi, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { TDSMobileAITProvider } from '@toss/tds-mobile-ait'

vi.mock('../../platform/sdk', () => ({
  haptic: vi.fn(async () => {}),
}))

import { ResultScreen } from '../ResultScreen'
import { clearResultDetail, setResultReason, setResultRows } from '../../games/shared/resultDetail'
import { PIECES } from '../../domain/pieces'
import { haptic } from '../../platform/sdk'

afterEach(() => {
  cleanup()
  vi.mocked(haptic).mockClear()
})

function renderResult() {
  return render(
    <TDSMobileAITProvider brandPrimaryColor="#3182F6">
      <ResultScreen loser={PIECES[0]} onAgain={() => {}} onOtherGame={() => {}} />
    </TDSMobileAITProvider>,
  )
}

test('벌칙자를 기다림 없이 바로 보여 준다', () => {
  renderResult()
  expect(screen.getByText('주황 여우')).toBeInTheDocument()
  expect(screen.queryByText('두구두구…')).not.toBeInTheDocument()
})

test('결과를 보여 줄 때 진동은 한 번만 울린다', () => {
  const { rerender } = renderResult()
  rerender(
    <TDSMobileAITProvider brandPrimaryColor="#3182F6">
      <ResultScreen loser={PIECES[0]} onAgain={() => {}} onOtherGame={() => {}} />
    </TDSMobileAITProvider>,
  )
  expect(haptic).toHaveBeenCalledTimes(1)
  expect(haptic).toHaveBeenCalledWith('success')
})

test('게임이 남긴 벌칙 이유와 기록 순위를 함께 보여 주고, 벌칙자 줄을 표시한다', () => {
  clearResultDetail()
  setResultReason('중앙에서 3.2 벗어남')
  setResultRows([
    { piece: PIECES[1], text: '중앙에서 0.4' },
    { piece: PIECES[0], text: '중앙에서 3.2' },
  ])
  renderResult()
  expect(screen.getByText('중앙에서 3.2 벗어남')).toBeInTheDocument()
  const items = screen.getAllByRole('listitem')
  expect(items).toHaveLength(2)
  expect(items[1].className).toContain('rs-rank-lose')
  expect(items[1].textContent).toContain('중앙에서 3.2')
  clearResultDetail()
})

test('남긴 내용이 없으면 이유·순위 없이 벌칙자만 보인다', () => {
  clearResultDetail()
  renderResult()
  expect(screen.queryAllByRole('listitem')).toHaveLength(0)
})
