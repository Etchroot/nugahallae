import { test, expect, vi, describe } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { HomeScreen } from '../HomeScreen'
import { GAMES } from '../../games/registry'

function renderHome(onPickGame = vi.fn()) {
  render(<HomeScreen onPickGame={onPickGame} />)
  return onPickGame
}
const search = () => screen.getByPlaceholderText('게임 이름 검색')
const cards = () => screen.getAllByTestId('game-card')

test('제목·한 줄 소개·검색창', () => {
  renderHome()
  expect(screen.getByRole('heading', { name: '누가할래' })).toBeInTheDocument()
  expect(screen.getByText('폰 하나로 벌칙자 정하기')).toBeInTheDocument()
  expect(search()).toBeInTheDocument()
})

test('분류 칩: 누르면 그 분류만 보이고, 전체를 누르면 돌아온다', () => {
  renderHome()
  const chip = (name: string) => screen.getByRole('button', { name })
  expect(chip('전체')).toHaveAttribute('aria-pressed', 'true')
  fireEvent.click(chip('말하기'))
  const talk = GAMES.filter((g) => g.category === '말하기')
  expect(talk.length).toBeGreaterThan(0)
  expect(cards()).toHaveLength(talk.length)
  expect(screen.getByText('라이어 게임')).toBeInTheDocument()
  expect(screen.queryByText('돌림판')).not.toBeInTheDocument()
  fireEvent.click(chip('전체'))
  expect(cards()).toHaveLength(GAMES.length)
})

test('검색 중에는 분류 칩을 숨기고 전체에서 찾는다', () => {
  renderHome()
  fireEvent.click(screen.getByRole('button', { name: '말하기' }))
  fireEvent.change(search(), { target: { value: '돌림판' } })
  expect(screen.queryByRole('button', { name: '말하기' })).not.toBeInTheDocument()
  expect(cards()).toHaveLength(1)
})

test('모든 게임에 분류가 있다', () => {
  expect(GAMES.filter((g) => !g.category).map((g) => g.id)).toEqual([])
})

test('카드는 registry 수와 같고 개수가 보인다', () => {
  renderHome()
  expect(cards()).toHaveLength(GAMES.length)
  expect(screen.getByText('게임 목록')).toBeInTheDocument()
  expect(screen.getByText(`${GAMES.length}개`)).toBeInTheDocument()
  expect(screen.getByText('인기')).toBeInTheDocument()
  expect(screen.getByText('NEW')).toBeInTheDocument()
})

test('검색: 부분 일치, 공백 무시, 결과 없음, 지우면 복귀', () => {
  renderHome()
  fireEvent.change(search(), { target: { value: '잔' } })
  expect(cards()).toHaveLength(1)
  expect(screen.getByText('잔 채우기')).toBeInTheDocument()
  expect(screen.getByText('1개')).toBeInTheDocument()
  fireEvent.change(search(), { target: { value: '  사다리 ' } })
  expect(cards()).toHaveLength(1)
  expect(screen.getByText('사다리 타기')).toBeInTheDocument()
  fireEvent.change(search(), { target: { value: '없는게임' } })
  expect(screen.queryAllByTestId('game-card')).toHaveLength(0)
  expect(screen.getByText("'없는게임' 검색 결과 없음")).toBeInTheDocument()
  fireEvent.change(search(), { target: { value: '' } })
  expect(cards()).toHaveLength(GAMES.length)
  expect(screen.getByText(`${GAMES.length}개`)).toBeInTheDocument()
})

test('한 줄 설명으로도 검색된다', () => {
  renderHome()
  fireEvent.change(search(), { target: { value: '꾹 눌러 붓기' } })
  expect(cards()).toHaveLength(1)
})

test('홈에 인원수·벌칙 입력이 없다', () => {
  renderHome()
  expect(screen.queryByText('인원수')).not.toBeInTheDocument()
  expect(screen.queryByLabelText('인원 늘리기')).not.toBeInTheDocument()
  expect(screen.queryByPlaceholderText(/벌칙/)).not.toBeInTheDocument()
})

test('카드를 누르면 onPickGame', () => {
  const pick = renderHome()
  fireEvent.click(screen.getByText('돌림판'))
  expect(pick).toHaveBeenCalledWith('roulette')
})

test('NEW 배지는 손가락 룰렛에만', () => {
  renderHome()
  const withNew = cards().filter((c) => c.textContent?.includes('NEW'))
  expect(withNew).toHaveLength(1)
  expect(withNew[0].textContent).toContain('손가락 룰렛')
})

test('지우기 버튼은 글자가 있을 때만 보이고 누르면 전체 목록이 돌아온다', () => {
  renderHome()
  expect(screen.queryByLabelText('검색어 지우기')).not.toBeInTheDocument()
  fireEvent.change(search(), { target: { value: '잔' } })
  expect(cards()).toHaveLength(1)
  fireEvent.click(screen.getByLabelText('검색어 지우기'))
  expect(search()).toHaveValue('')
  expect(cards()).toHaveLength(GAMES.length)
  expect(screen.queryByLabelText('검색어 지우기')).not.toBeInTheDocument()
})

describe('최근 한 게임', () => {
  const renderRecent = (recent: string[]) => {
    const pick = vi.fn()
    render(<HomeScreen onPickGame={pick} recent={recent} />)
    return pick
  }
  test('기록이 없으면 섹션이 없다', () => {
    renderRecent([])
    expect(screen.queryByText('최근 한 게임')).not.toBeInTheDocument()
    expect(screen.queryAllByTestId('recent-card')).toHaveLength(0)
  })
  test('기록이 있으면 게임 목록 위에 최대 2개, game-card 개수는 그대로', () => {
    renderRecent(['pour', 'roulette', 'ladder'])
    const head = screen.getByText('최근 한 게임')
    const pick = screen.getByText('게임 목록')
    expect(head.compareDocumentPosition(pick) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    const rc = screen.getAllByTestId('recent-card')
    expect(rc).toHaveLength(2)
    expect(rc[0].textContent).toContain('잔 채우기')
    expect(rc[1].textContent).toContain('돌림판')
    expect(cards()).toHaveLength(GAMES.length)
  })
  test('누르면 onPickGame, 검색 중에는 숨김', () => {
    const pick = renderRecent(['pour'])
    fireEvent.click(screen.getByTestId('recent-card'))
    expect(pick).toHaveBeenCalledWith('pour')
    fireEvent.change(search(), { target: { value: '돌림' } })
    expect(screen.queryByText('최근 한 게임')).not.toBeInTheDocument()
    fireEvent.change(search(), { target: { value: '' } })
    expect(screen.getByText('최근 한 게임')).toBeInTheDocument()
  })
  test('모르는 id는 건너뛴다', () => {
    renderRecent(['ghost'])
    expect(screen.queryByText('최근 한 게임')).not.toBeInTheDocument()
  })
})
