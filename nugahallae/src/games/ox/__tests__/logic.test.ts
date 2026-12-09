import { test, expect } from 'vitest'
import { MAX_MS, ROUNDS, STATEMENTS, makeQuestionSets, makeQuestions, makeRecord, recordText, scoreOf, whyText } from '../logic'
import { drawPieces } from '../../../domain/pieces'
import { settleWorst } from '../../shared/settle'

const seeded = (seed: number) => {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}
const pieces = drawPieces(3, () => 0.5)

test('문장은 50개 이상, 겹치지 않고, O와 X가 반반쯤', () => {
  expect(STATEMENTS.length).toBeGreaterThanOrEqual(50)
  expect(new Set(STATEMENTS.map((s) => s.text)).size).toBe(STATEMENTS.length)
  const o = STATEMENTS.filter((s) => s.answer).length
  expect(o / STATEMENTS.length).toBeGreaterThan(0.4)
  expect(o / STATEMENTS.length).toBeLessThan(0.6)
})

test('문장은 화면에 들어갈 길이', () => {
  for (const s of STATEMENTS) expect(s.text.length, s.text).toBeLessThanOrEqual(24)
})

test('문제는 5개, 서로 다르고, 같은 rng면 같다', () => {
  for (const rng of [seeded(1), seeded(9), () => 0.5, () => 0, () => 0.999999]) {
    const qs = makeQuestions(rng)
    expect(qs).toHaveLength(ROUNDS)
    expect(new Set(qs.map((q) => q.text)).size).toBe(ROUNDS)
  }
  expect(makeQuestions(seeded(5))).toEqual(makeQuestions(seeded(5)))
  expect(makeQuestions(seeded(5))).not.toEqual(makeQuestions(seeded(6)))
})

test('사람마다 다른 문제: 10명까지 서로 겹치지 않고 모두 5개', () => {
  for (const rng of [seeded(1), seeded(9), () => 0, () => 0.999999]) {
    const sets = makeQuestionSets(10, rng)
    expect(sets).toHaveLength(10)
    sets.forEach((s) => expect(s).toHaveLength(ROUNDS))
    expect(new Set(sets.flat().map((q) => q.text)).size).toBe(10 * ROUNDS)
  }
  // 문장이 모자라도 한 사람 안에서는 겹치지 않는다
  makeQuestionSets(20, seeded(2)).forEach((s) => expect(new Set(s.map((q) => q.text)).size).toBe(ROUNDS))
})

test('정답 수가 적을수록 나쁘고, 같으면 오래 걸린 쪽이 나쁘다', () => {
  const rows = [makeRecord(pieces[0], 3, 9000), makeRecord(pieces[1], 2, 2000), makeRecord(pieces[2], 3, 12000)]
  const s = settleWorst(rows, scoreOf, 'higher', () => 0)
  expect(s.loser.piece.id).toBe(pieces[1].id)
  expect(s.ranked.map((r) => r.piece.id)).toEqual([pieces[0].id, pieces[2].id, pieces[1].id])
  const t = settleWorst([makeRecord(pieces[0], 4, 5000), makeRecord(pieces[1], 4, 5010)], scoreOf, 'higher', () => 0)
  expect(t.loser.piece.id).toBe(pieces[1].id)
  expect(t.tie).toBe(false)
  // 시간이 상한이어도 정답 하나 차이를 넘지 못한다
  expect(scoreOf(makeRecord(pieces[0], 5, MAX_MS))).toBeLessThan(scoreOf(makeRecord(pieces[1], 4, 0)))
})

test('기록 문구', () => {
  const r = makeRecord(pieces[0], 4, 6214)
  expect(r.ms).toBe(6210)
  expect(recordText(r)).toBe('4개 맞힘 · 6.21초')
  expect(whyText(r)).toBe('정답 4개, 가장 적음')
  expect(whyText(r, [r, makeRecord(pieces[1], 5, 100)])).toBe('정답 4개, 가장 적음')
  expect(whyText(r, [r, makeRecord(pieces[1], 4, 100)])).toBe('정답 4개 동점, 가장 느림')
  expect(makeRecord(pieces[0], 0, MAX_MS + 1).ms).toBe(MAX_MS)
})
