import { test, expect } from 'vitest'
import {
  ANSWERS, LIMIT_MS, QUESTION_COUNT, START_STATE, applyAnswer, kindOf, makeQuestions, makeRecord, recordText, remix, scoreOf,
  whyText,
} from '../logic'
import { drawPieces } from '../../../domain/pieces'

const pieces = drawPieces(2, () => 0.5)
const seeded = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0
  return seed / 4294967296
}
/** 정해 둔 값을 차례로 돌려주는 rng */
const seq = (...vals: number[]) => {
  let i = 0
  return () => vals[i++ % vals.length]
}

test('버튼은 다섯 개: 청기·백기 올려/내려와 가만히', () => {
  expect(ANSWERS.map((a) => a.label)).toEqual(['청기 올려', '백기 올려', '청기 내려', '백기 내려', '가만히'])
})

test('깃발 상태 바꾸기', () => {
  expect(applyAnswer(START_STATE, 'blueUp')).toEqual({ blue: true, white: false })
  expect(applyAnswer({ blue: true, white: false }, 'whiteUp')).toEqual({ blue: true, white: true })
  expect(applyAnswer({ blue: true, white: true }, 'blueDown')).toEqual({ blue: false, white: true })
  expect(applyAnswer({ blue: false, white: true }, 'whiteDown')).toEqual(START_STATE)
  expect(applyAnswer({ blue: true, white: false }, 'stay')).toEqual({ blue: true, white: false })
})

test('세 가지 명령문과 그 정답', () => {
  // kind, flag, fakeUp 순서로 rng를 쓴다
  const simple = makeQuestions(seq(0.1, 0.1, 0.1))[0]
  expect(simple.text).toBe('청기 올려')
  expect(simple.answer).toBe('blueUp')
  const compound = makeQuestions(seq(0.5, 0.9, 0.9))[0]
  expect(compound.text).toBe('청기 내리지 말고 백기 올려')
  expect(compound.answer).toBe('whiteUp')
  const dont = makeQuestions(seq(0.9, 0.9, 0.1))[0]
  expect(dont.text).toBe('백기 올리지 마')
  expect(dont.answer).toBe('stay')
  expect(dont.after).toEqual(dont.before)
})

test('10문제: 깃발 상태가 이어지고, 움직이는 명령은 늘 지금과 반대 방향이다', () => {
  for (const rng of [seeded(1), seeded(2), seeded(99), () => 0, () => 0.999999, () => 0.5]) {
    const qs = makeQuestions(rng)
    expect(qs).toHaveLength(QUESTION_COUNT)
    let state = START_STATE
    qs.forEach((q, i) => {
      expect(q.before).toEqual(state)
      expect(q.after).toEqual(applyAnswer(state, q.answer))
      if (q.answer === 'stay') {
        expect(q.text).toMatch(/^(청기|백기) (올리지|내리지) 마$/)
        // 가만히가 두 번 이어지지 않는다
        if (i > 0) expect(qs[i - 1].answer).not.toBe('stay')
      } else {
        expect(q.after).not.toEqual(state)
        const label = ANSWERS.find((a) => a.id === q.answer)!.label
        expect(q.text.endsWith(label)).toBe(true)
        expect(q.text).toMatch(/^((청기|백기) (올리지|내리지) 말고 )?(청기|백기) (올려|내려)$/)
      }
      state = q.after
    })
  }
  expect(makeQuestions(seeded(4))).toEqual(makeQuestions(seeded(4)))
})

test('"~지 말고" 문장은 서로 다른 깃발을 말한다', () => {
  for (let s = 1; s <= 20; s++) {
    for (const q of makeQuestions(seeded(s))) {
      const m = q.text.match(/^(청기|백기) \S+ 말고 (청기|백기)/)
      if (m) expect(m[1]).not.toBe(m[2])
    }
  }
})

test('기록: 틀릴 때마다 1초, 못 풀면 30초와 남은 문제', () => {
  const clean = makeRecord(pieces[0], 8200.4, 0, 0)
  expect(clean.ms).toBe(8200)
  expect(recordText(clean)).toBe('8.20초')
  const sloppy = makeRecord(pieces[1], 8200, 2, 0)
  expect(sloppy.ms).toBe(10200)
  expect(recordText(sloppy)).toBe('10.20초 (실수 2번 +2초)')
  expect(whyText(sloppy)).toBe('10.20초로 가장 느림')
  const late = makeRecord(pieces[1], LIMIT_MS, 1, 3)
  expect(recordText(late)).toBe('30초 (3문제 남음)')
  expect(whyText(late)).toBe('끝까지 못 풂')
  expect(scoreOf(late)).toBeGreaterThan(scoreOf(makeRecord(pieces[0], LIMIT_MS, 0, 0)))
  expect(scoreOf(sloppy)).toBeGreaterThan(scoreOf(clean))
})

test('remix: 종류 구성은 같고 순서·깃발은 새로, 규칙은 그대로', () => {
  const texts = new Set<string>()
  for (let s = 1; s <= 40; s++) {
    const rng = seeded(s)
    const base = makeQuestions(rng)
    const qs = remix(base, rng)
    expect(qs).toHaveLength(QUESTION_COUNT)
    expect(qs.map(kindOf).sort()).toEqual(base.map(kindOf).sort())
    let state = START_STATE
    qs.forEach((q, i) => {
      expect(q.before).toEqual(state)
      expect(q.after).toEqual(applyAnswer(state, q.answer))
      if (q.answer === 'stay') {
        if (i > 0) expect(qs[i - 1].answer).not.toBe('stay')
      } else {
        expect(q.after).not.toEqual(state)
      }
      state = q.after
    })
    texts.add(qs.map((q) => q.text).join('|'))
    expect(qs.map((q) => q.text)).not.toEqual(base.map((q) => q.text))
  }
  expect(texts.size).toBeGreaterThan(35)
})
