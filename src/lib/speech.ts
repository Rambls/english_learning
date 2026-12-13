export function speak(text: string): void {
  try {
    const t = text.replace(/\(.*?\)/g, ' ').replace(/\s*\/\s*/g, ', ')
    // iPhone: ask to play even with the ringer switch on silent (Safari's Audio Session API)
    const { audioSession } = navigator as Navigator & { audioSession?: { type: string } }
    if (audioSession) audioSession.type = 'playback'
    // cancelling an idle synthesizer can swallow the next word on iOS
    if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel()
    // Safari may stay paused after the app was in the background
    speechSynthesis.resume()
    const u = new SpeechSynthesisUtterance(t)
    u.lang = 'en-GB'
    u.rate = 0.9
    speechSynthesis.speak(u)
  } catch {
    /* speech synthesis is not available in this browser */
  }
}

export const cambridgeUrl = (en: string): string =>
  'https://dictionary.cambridge.org/dictionary/english/' +
  encodeURIComponent(
    en
      .toLowerCase()
      .replace(/\(.*?\)/g, ' ')
      .split('/')[0]
      .trim()
      .replace(/^to\s+/, '')
      .replace(/\s+/g, '-'),
  )
