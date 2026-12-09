import { test, expect } from 'vitest'
import {
  LIMIT_MS, SENTENCES, SENTENCE_LEN, hasTypo, isComplete, makeRecord, matchedLength, pickSentences, recordText,
  scoreOf, whyText,
} from '../logic'
import { drawPieces } from '../../../domain/pieces'

const pieces = drawPieces(2, () => 0.5)

test('문장은 20개, 모두 글자 수가 같은(11자) 한글 문장이고 겹치지 않는다', () => {
  expect(SENTENCES).toHaveLength(20)
  expect(new Set(SENTENCES).size).toBe(20)
  for (const s of SENTENCES) {
    expect(s.length, s).toBe(SENTENCE_LEN)
    // 한글 음절과 한 칸 띄어쓰기만(문장 부호·영문·숫자 없음)
    expect(s, s).toMatch(/^[가-힣]+( [가-힣]+)+$/)
  }
})

test('받침 있는 글자가 문장마다 들어 있다', () => {
  const hasBatchim = (ch: string) => ch !== ' ' && (ch.charCodeAt(0) - 0xac00) % 28 !== 0
  for (const s of SENTENCES) expect(Array.from(s).some(hasBatchim), s).toBe(true)
})

test('사람 수만큼 서로 다른 문장을 고른다', () => {
  for (const r of [0, 0.5, 0.999999, 1]) {
    const list = pickSentences(() => r, 10)
    expect(list).toHaveLength(10)
    expect(new Set(list).size).toBe(10)
    for (const s of list) expect(SENTENCES).toContain(s)
  }
  expect(pickSentences(() => 0.3, 5)).toEqual(pickSentences(() => 0.3, 5))
})

test('오타는 생긴 즉시 알린다(조합 중인 마지막 글자는 봐준다)', () => {
  const t = '창문 좀 열어 줄래요'
  expect(hasTypo(t, '')).toBe(false)
  expect(hasTypo(t, '창문 좀')).toBe(false)
  // 마지막 글자는 조합 중일 수 있다: '여' → '열'
  expect(hasTypo(t, '창문 좀 여')).toBe(false)
  expect(hasTypo(t, '창믄')).toBe(false)
  // 틀린 글자 뒤로 한 글자라도 더 치면 바로 오타
  expect(hasTypo(t, '창믄 ')).toBe(true)
  expect(hasTypo(t, '창믄 좀 열어')).toBe(true)
  // 끝까지 쳤으면 마지막 글자도 따진다
  expect(hasTypo(t, '창문 좀 열어 줄래ㅇ')).toBe(true)
  expect(hasTypo(t, t + ' ')).toBe(true)
  expect(hasTypo(t, t)).toBe(false)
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
