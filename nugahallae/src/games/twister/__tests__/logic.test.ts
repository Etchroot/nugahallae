import { test, expect, describe } from 'vitest'
import { drawPieces } from '../../../domain/pieces'
import { settleWorst } from '../../shared/settle'
import {
  SENTENCES, WRONG_SCORE, makeRecord, pickSentences, recordText, scoreOf, syllables, whyText,
} from '../logic'

const [a, b, c] = drawPieces(3, () => 0.5)

describe('문장 목록', () => {
  test('겹치지 않고, 최대 인원(10명)에게 하나씩 줄 만큼 있다', () => {
    expect(SENTENCES.length).toBeGreaterThanOrEqual(10)
    expect(new Set(SENTENCES).size).toBe(SENTENCES.length)
  })
  test('길이가 비슷하다: 모두 19~24음절', () => {
    for (const s of SENTENCES) {
      expect(syllables(s), s).toBeGreaterThanOrEqual(19)
      expect(syllables(s), s).toBeLessThanOrEqual(24)
    }
    expect(syllables('가나, 다 라.')).toBe(4)
  })
})

describe('pickSentences', () => {
  test('사람 수만큼, 서로 다른 문장', () => {
    for (const r of [0, 0.33, 0.5, 0.9999999, 1]) {
      const list = pickSentences(() => r, 10)
      expect(list).toHaveLength(10)
      expect(new Set(list).size).toBe(10)
      for (const s of list) expect(SENTENCES).toContain(s)
    }
  })
  test('같은 rng면 같은 문장', () => {
    expect(pickSentences(() => 0.33, 4)).toEqual(pickSentences(() => 0.33, 4))
  })
})

describe('기록·점수', () => {
  test('성공은 걸린 시간(초), 틀림은 1000', () => {
    expect(scoreOf(makeRecord(a, true, 4.2))).toBe(4.2)
    expect(scoreOf(makeRecord(a, false, 1.1))).toBe(WRONG_SCORE)
    expect(WRONG_SCORE).toBe(1000)
  })
  test('시간은 소수 둘째 자리까지', () => {
    expect(makeRecord(a, true, 4.2349).timeSec).toBe(4.23)
    expect(recordText(makeRecord(a, true, 4.2))).toBe('4.20초')
    expect(recordText(makeRecord(a, false, 4.2))).toBe('틀림')
  })
  test('연출 문구', () => {
    expect(whyText(makeRecord(a, false, 3))).toBe('틀리게 읽음')
    expect(whyText(makeRecord(a, true, 7.5))).toBe('7.50초로 가장 느림')
  })
  test('틀린 사람이 가장 나쁘고, 모두 맞히면 가장 느린 사람', () => {
    const rows = [makeRecord(a, true, 9), makeRecord(b, false, 1), makeRecord(c, true, 3)]
    expect(settleWorst(rows, scoreOf, 'higher', () => 0.5).loser.piece).toBe(b)
    const ok = [makeRecord(a, true, 9), makeRecord(b, true, 5), makeRecord(c, true, 3)]
    expect(settleWorst(ok, scoreOf, 'higher', () => 0.5).loser.piece).toBe(a)
  })
  test('틀린 사람이 둘이면 동점(rng)', () => {
    const rows = [makeRecord(a, false, 1), makeRecord(b, false, 2), makeRecord(c, true, 3)]
    const s = settleWorst(rows, scoreOf, 'higher', () => 0)
    expect(s.tie).toBe(true)
    expect(s.loser.piece).toBe(a)
  })
})
