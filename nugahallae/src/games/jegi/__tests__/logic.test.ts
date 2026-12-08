import { test, expect } from 'vitest'
import {
  FIRST_FLIGHT_MS, FOOT, KICK_LOCK_MS, MAX_KICKS, MIN_FLIGHT_MS, PEAK, ZONE_HI, ZONE_LO, canKick, flightMs, groundMs,
  heightAt, inZone, makeRecord, recordText, whyText,
} from '../logic'
import { drawPieces } from '../../../domain/pieces'
import { settleWorst } from '../../shared/settle'

const pieces = drawPieces(3, () => 0.5)

test('찰 때마다 조금씩 빨라지고 0.8초보다 빨라지지는 않는다', () => {
  expect(MAX_KICKS).toBe(30)
  expect(flightMs(0)).toBe(FIRST_FLIGHT_MS)
  expect(flightMs(1)).toBeLessThan(flightMs(0))
  expect(flightMs(10)).toBeLessThan(flightMs(9))
  expect(flightMs(29)).toBe(MIN_FLIGHT_MS)
  expect(flightMs(100)).toBe(MIN_FLIGHT_MS)
})

test('높이는 포물선: 발 높이 → 꼭대기 → 발 높이 → 바닥', () => {
  for (const k of [0, 7, 29]) {
    const T = flightMs(k)
    expect(heightAt(k, 0)).toBeCloseTo(FOOT, 10)
    expect(heightAt(k, T / 2)).toBeCloseTo(PEAK, 10)
    expect(heightAt(k, T)).toBeCloseTo(FOOT, 10)
    // 좌우 대칭
    expect(heightAt(k, T * 0.25)).toBeCloseTo(heightAt(k, T * 0.75), 10)
    // 오르는 동안 커지고 내리는 동안 작아진다
    expect(heightAt(k, T * 0.3)).toBeGreaterThan(heightAt(k, T * 0.2))
    expect(heightAt(k, T * 0.9)).toBeLessThan(heightAt(k, T * 0.8))
    expect(heightAt(k, groundMs(k))).toBeCloseTo(0, 6)
    expect(heightAt(k, groundMs(k) + 500)).toBe(0)
    expect(groundMs(k)).toBeGreaterThan(T)
  }
})

test('구간 판정', () => {
  expect(inZone(FOOT)).toBe(true)
  expect(inZone(ZONE_LO)).toBe(true)
  expect(inZone(ZONE_HI)).toBe(true)
  expect(inZone(ZONE_HI + 0.01)).toBe(false)
  expect(inZone(ZONE_LO - 0.01)).toBe(false)
})

test('내려오는 중에 구간 안일 때만 찰 수 있다', () => {
  for (const k of [0, 12, 29]) {
    const T = flightMs(k)
    expect(canKick(k, T)).toBe(true)
    expect(canKick(k, T * 0.95)).toBe(true)
    // 꼭대기·오르는 중
    expect(canKick(k, T / 2)).toBe(false)
    expect(canKick(k, T * 0.2)).toBe(false)
    // 찬 직후(구간 안이지만 오르는 중)
    expect(canKick(k, 10)).toBe(false)
    // 바닥
    expect(canKick(k, groundMs(k))).toBe(false)
  }
})

test('찰 수 있는 시간이 가장 빠를 때도 0.1초보다 길다', () => {
  let open = 0
  for (let ms = 0; ms < groundMs(29); ms++) if (canKick(29, ms)) open++
  expect(open).toBeGreaterThan(100)
})

test('연타 잠금이 풀릴 때는 제기가 이미 구간 위로 벗어나 있다', () => {
  for (const k of [0, 15, 29]) expect(heightAt(k, KICK_LOCK_MS)).toBeGreaterThan(ZONE_HI)
})

test('기록: 적게 찬 사람이 나쁘다', () => {
  const rows = [makeRecord(pieces[0], 12), makeRecord(pieces[1], 3), makeRecord(pieces[2], 40)]
  expect(rows[2].kicks).toBe(MAX_KICKS)
  const s = settleWorst(rows, (r) => r.kicks, 'lower', () => 0)
  expect(s.loser.piece.id).toBe(pieces[1].id)
  expect(recordText(rows[1])).toBe('3번')
  expect(whyText(rows[1])).toBe('3번으로 가장 적음')
})
