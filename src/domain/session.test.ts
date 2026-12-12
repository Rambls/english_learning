import { describe, expect, it } from 'vitest'
import { REINFORCE_GAP, applyResult, makeRun } from './session'

describe('applyResult', () => {
  it('records a correct answer for a known word', () => {
    const { run, record } = applyResult(makeRun([1, 2], []), true)
    expect(record).toEqual({ i: 1, ok: true })
    expect(run).toMatchObject({ pos: 1, ok: 1 })
  })

  it('does not record the first success of a new word and shows it again later', () => {
    const start = makeRun([10, 11, 12, 13, 14, 15], [10])
    const { run, record } = applyResult(start, true)
    expect(record).toBeNull()
    expect(run.queue[REINFORCE_GAP]).toBe(10)
    expect(run.queue).toHaveLength(7)
    expect(run.ok).toBe(0)
  })

  it('records a new word on its second success and counts it as first-try correct', () => {
    let run = makeRun([10, 11], [10])
    run = applyResult(run, true).run // 10: first pass
    run = applyResult(run, true).run // 11
    const { run: next, record } = applyResult(run, true) // 10 again
    expect(record).toEqual({ i: 10, ok: true })
    expect(next.ok).toBe(2)
  })

  it('records a wrong answer at once and puts the word at the end, only once', () => {
    let run = makeRun([1, 2], [])
    let r = applyResult(run, false)
    expect(r.record).toEqual({ i: 1, ok: false })
    expect(r.run.queue).toEqual([1, 2, 1])
    run = applyResult(r.run, true).run // 2
    r = applyResult(run, false) // 1 again, wrong again
    expect(r.run.queue).toEqual([1, 2, 1])
    expect(r.run.wrong).toEqual([1])
  })

  it('does not count a word as first-try correct after a mistake', () => {
    let run = applyResult(makeRun([1], []), false).run
    run = applyResult(run, true).run
    expect(run.ok).toBe(0)
  })

  it('does not mutate the previous run', () => {
    const start = makeRun([1, 2, 3], [1])
    const frozen = JSON.stringify(start)
    applyResult(start, true)
    expect(JSON.stringify(start)).toBe(frozen)
  })
})
