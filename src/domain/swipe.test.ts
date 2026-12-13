import { describe, expect, it } from 'vitest'
import { SWIPE_DISTANCE, swipeResult } from './swipe'

describe('swipeResult', () => {
  it('tells right from left', () => {
    expect(swipeResult(120, 10)).toBe(true)
    expect(swipeResult(-120, -10)).toBe(false)
  })
  it('ignores taps, short drags and scrolling', () => {
    expect(swipeResult(0, 0)).toBeNull()
    expect(swipeResult(SWIPE_DISTANCE - 1, 0)).toBeNull()
    expect(swipeResult(100, 200)).toBeNull()
  })
})
