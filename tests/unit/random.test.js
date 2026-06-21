import { describe, it, expect } from 'vitest'
import { randInt, randFloat, pickRandom, weightedPick, clamp, pairKey } from '../../src/utils/random'
import { setMockRandom, mockRandomSequence } from '../setup'

describe('random utils', () => {
  describe('randInt', () => {
    it('should return integer within range', () => {
      setMockRandom(0)
      expect(randInt(1, 10)).toBe(1)
      setMockRandom(0.99)
      expect(randInt(1, 10)).toBe(10)
      setMockRandom(0.5)
      expect(randInt(0, 100)).toBe(50)
    })

    it('should handle equal min and max', () => {
      expect(randInt(5, 5)).toBe(5)
    })
  })

  describe('randFloat', () => {
    it('should return float within range', () => {
      setMockRandom(0)
      expect(randFloat(0, 1)).toBe(0)
      setMockRandom(1)
      expect(randFloat(0, 1)).toBe(1)
      setMockRandom(0.3)
      expect(randFloat(10, 20)).toBeCloseTo(13, 0)
    })
  })

  describe('pickRandom', () => {
    it('should pick random element', () => {
      const arr = ['a', 'b', 'c']
      setMockRandom(0)
      expect(pickRandom(arr)).toBe('a')
      setMockRandom(0.99)
      expect(pickRandom(arr)).toBe('c')
    })
  })

  describe('weightedPick', () => {
    it('should pick based on weights', () => {
      const items = [
      { key: 'a', weight: 10 },
      { key: 'b', weight: 20 },
      { key: 'c', weight: 70 },
    ]
      setMockRandom(0.05)
      expect(weightedPick(items).key).toBe('a')
      setMockRandom(0.3)
      expect(weightedPick(items).key).toBe('b')
      setMockRandom(0.8)
      expect(weightedPick(items).key).toBe('c')
    })
  })

  describe('clamp', () => {
    it('should clamp value to range', () => {
      expect(clamp(5, 0, 10)).toBe(5)
      expect(clamp(-5, 0, 10)).toBe(0)
      expect(clamp(15, 0, 10)).toBe(10)
      expect(clamp(0, 0, 100)).toBe(0)
      expect(clamp(100, 0, 100)).toBe(100)
    })
  })

  describe('pairKey', () => {
    it('should generate consistent key', () => {
      expect(pairKey('a', 'b')).toBe('a|b')
      expect(pairKey('b', 'a')).toBe('a|b')
      expect(pairKey('t1', 't2')).toBe(pairKey('t2', 't1'))
    })
  })
})
