import { describe, expect, it } from 'vitest'
import { isTelegramLaunch } from './telegram'

describe('isTelegramLaunch', () => {
  it('recognises the launch data Telegram puts into the hash', () => {
    expect(isTelegramLaunch('#tgWebAppData=query_id%3D1&tgWebAppVersion=7.10&tgWebAppPlatform=ios')).toBe(
      true,
    )
    expect(isTelegramLaunch('#tgWebAppVersion=6.0')).toBe(true)
  })

  it('leaves ordinary addresses alone', () => {
    for (const hash of ['', '#/', '#/login', '#/words/12', '#access_token=abc']) {
      expect(isTelegramLaunch(hash)).toBe(false)
    }
  })
})
