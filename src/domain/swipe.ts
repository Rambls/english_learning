export const SWIPE_DISTANCE = 80

/** Right swipe: "I know it" (true), left: "still learning" (false), anything else: nothing (null). */
export function swipeResult(dx: number, dy: number): boolean | null {
  if (Math.abs(dx) < SWIPE_DISTANCE || Math.abs(dx) < Math.abs(dy) * 1.5) return null
  return dx > 0
}
