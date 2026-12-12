export function speak(text: string): void {
  try {
    const t = text.replace(/\(.*?\)/g, ' ').replace(/\s*\/\s*/g, ', ')
    speechSynthesis.cancel()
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
