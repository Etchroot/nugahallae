import { expect, test } from 'vitest'
import { SPOTS, openOrder, seek } from '../logic'

test('숨을 곳은 5곳', () => {
  expect(SPOTS.map((s) => s.name)).toEqual(['옷장', '침대 밑', '커튼 뒤', '상자', '문 뒤'])
})

test('여는 순서는 다섯 곳을 한 번씩 담고 rng에 따라 달라진다', () => {
  const a = openOrder(() => 0)
  const b = openOrder(() => 0.9999)
  expect([...a].sort()).toEqual([0, 1, 2, 3, 4])
  expect([...b].sort()).toEqual([0, 1, 2, 3, 4])
  expect(a).not.toEqual(b)
})

test('빈 곳은 지나치고 처음 사람이 나온 곳에서 끝난다', () => {
  const plan = seek([4, 2, 4], [0, 1, 2, 3, 4], () => 0)
  expect(plan.foundStep).toBe(3)
  expect(plan.spot).toBe(2)
  expect(plan.hiders).toEqual([1])
  expect(plan.loser).toBe(1)
})

test('같은 곳에 여럿이면 그중 rng로 한 명', () => {
  expect(seek([3, 3, 0], [3, 0, 1, 2, 4], () => 0).loser).toBe(0)
  expect(seek([3, 3, 0], [3, 0, 1, 2, 4], () => 0.99).loser).toBe(1)
  expect(seek([3, 3, 0], [3, 0, 1, 2, 4], () => 0.99).hiders).toEqual([0, 1])
})
