import { test, expect } from 'vitest'
import { STARTS, dueum, judgeWord, pickStart, startHint, startsFor } from '../logic'

test('시작 낱말은 30개쯤이고 모두 조건에 맞는 한글 낱말', () => {
  expect(STARTS.length).toBeGreaterThanOrEqual(30)
  expect(new Set(STARTS).size).toBe(STARTS.length)
  for (const w of STARTS) expect(w).toMatch(/^[가-힣]{2,6}$/)
})

test('두음법칙: 지시된 글자들이 모두 바뀐다', () => {
  const table: Record<string, string> = {
    녀: '여', 뇨: '요', 뉴: '유', 니: '이',
    랴: '야', 려: '여', 례: '예', 료: '요', 류: '유', 리: '이',
    라: '나', 래: '내', 로: '노', 뢰: '뇌', 루: '누', 르: '느',
  }
  for (const [from, to] of Object.entries(table)) expect(dueum(from), from).toBe(to)
})

test('두음법칙: 받침은 그대로 두고, 해당 없는 글자는 null', () => {
  expect(dueum('력')).toBe('역')
  expect(dueum('락')).toBe('낙')
  expect(dueum('님')).toBe('임')
  expect(dueum('가')).toBeNull()
  expect(dueum('나')).toBeNull()
  expect(dueum('러')).toBeNull()
  expect(dueum('a')).toBeNull()
})

test('시작할 수 있는 글자와 안내 문구', () => {
  expect(startsFor('사과')).toEqual(['과'])
  expect(startsFor('요리')).toEqual(['리', '이'])
  expect(startHint('사과')).toBe("'과'")
  expect(startHint('요리')).toBe("'리' 또는 '이'")
})

test('판정: 맞는 낱말은 통과(앞뒤 빈칸은 뗀다)', () => {
  expect(judgeWord(' 과자 ', '사과', ['사과'])).toEqual({ ok: true, word: '과자' })
  expect(judgeWord('이발소', '요리', ['요리'])).toEqual({ ok: true, word: '이발소' })
  expect(judgeWord('리본', '요리', ['요리'])).toEqual({ ok: true, word: '리본' })
})

test('판정: 글자 수와 한글 여부', () => {
  for (const w of ['과', '과자과자과자과', 'apple', '과자1', '과 자', 'ㄱㅈ'])
    expect(judgeWord(w, '사과', ['사과'])).toEqual({ ok: false, reason: '한글 2~6글자로 입력' })
})

test('판정: 끝 글자로 시작하지 않으면 이유를 알려 준다', () => {
  expect(judgeWord('나무', '사과', ['사과'])).toEqual({ ok: false, reason: "'과' 글자로 시작하는 낱말만 가능" })
  expect(judgeWord('나무', '요리', ['요리'])).toEqual({ ok: false, reason: "'리' 또는 '이' 글자로 시작하는 낱말만 가능" })
})

test('판정: 이미 나온 말은 안 된다(시작 낱말 포함)', () => {
  expect(judgeWord('과자', '사과', ['사과', '과자', '자두', '두부', '부사', '사과'])).toEqual({
    ok: false,
    reason: '이미 나온 말',
  })
})

test('pickStart는 범위 안에서 고른다', () => {
  expect(pickStart(() => 0)).toBe(STARTS[0])
  expect(pickStart(() => 0.9999)).toBe(STARTS[STARTS.length - 1])
})
