import { test, expect } from 'vitest'
import {
  LIMIT_MS, SENTENCES, isComplete, makeRecord, matchedLength, pickSentence, recordText, scoreOf, whyText,
} from '../logic'
import { drawPieces } from '../../../domain/pieces'

const pieces = drawPieces(2, () => 0.5)

test('문장은 20개, 모두 10~14자의 한글 문장이고 겹치지 않는다', () => {
  expect(SENTENCES).toHaveLength(20)
  expect(new Set(SENTENCES).size).toBe(20)
  for (const s of SENTENCES) {
    expect(s.length, s).toBeGreaterThanOrEqual(10)
    expect(s.length, s).toBeLessThanOrEqual(14)
    // 한글 음절과 한 칸 띄어쓰기만(문장 부호·영문·숫자 없음)
    expect(s, s).toMatch(/^[가-힣]+( [가-힣]+)+$/)
  }
})

test('받침 있는 글자가 문장마다 들어 있다', () => {
  const hasBatchim = (ch: string) => ch !== ' ' && (ch.charCodeAt(0) - 0xac00) % 28 !== 0
  for (const s of SENTENCES) expect(Array.from(s).some(hasBatchim), s).toBe(true)
})

test('문장은 rng로 하나 고른다', () => {
  expect(pickSentence(() => 0)).toBe(SENTENCES[0])
  expect(pickSentence(() => 0.5)).toBe(SENTENCES[10])
  expect(pickSentence(() => 0.999999)).toBe(SENTENCES[19])
  expect(pickSentence(() => 1)).toBe(SENTENCES[19])
})

test('앞에서부터 같은 글자 수', () => {
  const t = '창문 좀 열어 줄래요'
  expect(matchedLength(t, '')).toBe(0)
  expect(matchedLength(t, '창문')).toBe(2)
  expect(matchedLength(t, '창문 좀 여')).toBe(5)
  expect(matchedLength(t, '창믄 좀')).toBe(1)
  expect(matchedLength(t, t + '!')).toBe(t.length)
})

test('완성 판정은 정확히 같을 때만', () => {
  const t = '창문 좀 열어 줄래요'
  expect(isComplete(t, t)).toBe(true)
  expect(isComplete(t, t + ' ')).toBe(false)
  expect(isComplete(t, '창문 좀 열어 줄래ㅇ')).toBe(false)
  expect(isComplete(t, '창문좀 열어 줄래요')).toBe(false)
})

test('기록: 다 쓰면 시간, 못 쓰면 40초와 남은 글자', () => {
  const ok = makeRecord(pieces[0], 9876.5, 0)
  expect(ok).toEqual({ piece: pieces[0], ms: 9877, left: 0 })
  expect(recordText(ok)).toBe('9.88초')
  expect(whyText(ok)).toBe('9.88초로 가장 느림')
  const late = makeRecord(pieces[1], 100, 4)
  expect(late.ms).toBe(LIMIT_MS)
  expect(recordText(late)).toBe('40초 (4자 남음)')
  expect(whyText(late)).toBe('끝까지 못 씀')
  expect(scoreOf(late)).toBeGreaterThan(scoreOf(makeRecord(pieces[0], LIMIT_MS, 0)))
  expect(scoreOf(makeRecord(pieces[0], 0, 9))).toBeGreaterThan(scoreOf(late))
})
