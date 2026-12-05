import { describe, expect, it } from 'vitest'
import { getGridPosition5, getGroupRects5, getMintermAt5 } from '@/lib/kmap/kMapLayout'

describe('five-variable K-map layout', () => {
  it('uses the fifth truth-table bit to choose the half and preserves Gray code', () => {
    expect(getMintermAt5(0, 0, 1)).toBe(1)
    expect(getMintermAt5(2, 3, 0)).toBe(28)
    expect(getMintermAt5(2, 3, 1)).toBe(29)
    for (let minterm = 0; minterm < 32; minterm++) {
      const { row, col, half } = getGridPosition5(minterm)
      expect(half).toBe(minterm % 2)
      expect(getMintermAt5(row, col, half)).toBe(minterm)
    }
  })

  it('keeps groups for E and its complement in their matching halves', () => {
    const wholeHalf = { rowStart: 0, rowEnd: 3, colStart: 0, colEnd: 3 }
    const evenMinterms = Array.from({ length: 16 }, (_, i) => i * 2)
    expect(getGroupRects5(evenMinterms)).toEqual([{ ...wholeHalf, half: 0 }])
    expect(getGroupRects5(evenMinterms.map((minterm) => minterm + 1))).toEqual([{ ...wholeHalf, half: 1 }])
  })
})
