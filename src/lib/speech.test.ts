import { afterEach, describe, expect, it, vi } from 'vitest'
import { speak } from './speech'

function stub(speaking: boolean) {
  const synth = { speaking, pending: false, cancel: vi.fn(), resume: vi.fn(), speak: vi.fn() }
  const audioSession = { type: 'auto' }
  vi.stubGlobal('speechSynthesis', synth)
  vi.stubGlobal('navigator', { audioSession })
  vi.stubGlobal(
    'SpeechSynthesisUtterance',
    class {
      constructor(public text: string) {}
    },
  )
  return { synth, audioSession }
}

afterEach(() => vi.unstubAllGlobals())

describe('speak', () => {
  it('asks for playback so the silent switch does not mute it', () => {
    const { synth, audioSession } = stub(false)
    speak('Burn out / Burned out')
    expect(audioSession.type).toBe('playback')
    expect(synth.speak.mock.calls[0]?.[0]).toMatchObject({ text: 'Burn out, Burned out', lang: 'en-GB' })
    expect(synth.cancel).not.toHaveBeenCalled()
  })
  it('stops the previous word first', () => {
    const { synth } = stub(true)
    speak('tall')
    expect(synth.cancel).toHaveBeenCalled()
  })
  it('does nothing where speech is not available', () => {
    expect(() => speak('tall')).not.toThrow()
  })
})
