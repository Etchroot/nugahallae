import { expect, test } from 'vitest'
import { splitSentences } from '../text'

test('마침표·느낌표·물음표 뒤에서 문장을 나눈다', () => {
  expect(splitSentences('하나예요. 둘! 셋일까요? 넷')).toEqual(['하나예요.', '둘!', '셋일까요?', '넷'])
})
test('소수점과 문장 한 개는 나누지 않는다', () => {
  expect(splitSentences('1.5초가 지나면 숫자가 가려져요.')).toEqual(['1.5초가 지나면 숫자가 가려져요.'])
  expect(splitSentences('')).toEqual([])
})
