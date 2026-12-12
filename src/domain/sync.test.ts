import { describe, expect, it, vi } from 'vitest'
import type { Word } from '../types'
import {
  SyncError,
  buildSyncRows,
  generateToken,
  parseScriptUrl,
  pingScript,
  pushProgress,
  toCsv,
  toTsv,
} from './sync'

const words: Word[] = ['Tall', 'Mess', 'Beat', 'Say, "hi"'].map((en) => ({
  en,
  tr: { uk: 'x' },
  learned: false,
}))
const URL_OK = 'https://script.google.com/macros/s/AKfycbxTEST_id-123/exec'
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } })

describe('buildSyncRows', () => {
  it('maps boxes to Learning / Learned and leaves new words empty', () => {
    const rows = buildSyncRows(words, {
      0: { b: 5, d: 0, w: 0 }, // learned
      1: { b: 1, d: 0, w: 0 }, // learning
      // 2: new
    })
    expect(rows.slice(0, 3)).toEqual([
      { en: 'Tall', learning: false, learned: true },
      { en: 'Mess', learning: true, learned: false },
      { en: 'Beat', learning: false, learned: false },
    ])
  })
  it('treats the learned threshold as learned', () => {
    expect(buildSyncRows(words, { 0: { b: 3, d: 0, w: 0 } })[0].learned).toBe(true)
    expect(buildSyncRows(words, { 0: { b: 2, d: 0, w: 0 } })[0]).toMatchObject({
      learning: true,
      learned: false,
    })
  })
})

describe('table export', () => {
  const rows = buildSyncRows(words, { 0: { b: 4, d: 0, w: 0 } })
  it('produces a tab-separated table for pasting', () => {
    expect(toTsv(rows).split('\n').slice(0, 2)).toEqual(['English\tLearning\tLearned', 'Tall\tFALSE\tTRUE'])
  })
  it('quotes CSV cells that contain commas or quotes', () => {
    expect(toCsv(rows).split('\n').at(-1)).toBe('"Say, ""hi""",FALSE,FALSE')
  })
})

describe('parseScriptUrl', () => {
  it('accepts Apps Script web app addresses only', () => {
    expect(parseScriptUrl(URL_OK)).toBe(URL_OK)
    expect(parseScriptUrl(`${URL_OK}?x=1#y`)).toBe(URL_OK)
    expect(parseScriptUrl('https://script.google.com/a/macros/example.com/s/AKfyc_1/exec')).not.toBeNull()
  })
  it('rejects other hosts, plain http, other paths and junk', () => {
    expect(parseScriptUrl('https://evil.example/macros/s/AKfyc/exec')).toBeNull()
    expect(parseScriptUrl('http://script.google.com/macros/s/AKfyc/exec')).toBeNull()
    expect(parseScriptUrl('https://script.google.com/home')).toBeNull()
    expect(parseScriptUrl('https://script.google.com/macros/s/AKfyc/dev')).toBeNull()
    expect(parseScriptUrl('nope')).toBeNull()
  })
})

describe('generateToken', () => {
  it('makes long random hex strings', () => {
    const a = generateToken()
    expect(a).toMatch(/^[0-9a-f]{48}$/)
    expect(generateToken()).not.toBe(a)
  })
})

describe('pingScript', () => {
  it('succeeds when the script identifies itself', async () => {
    const f = vi.fn().mockResolvedValue(json({ ok: true, service: 'vocabulary-sync', version: 1 }))
    await expect(pingScript(URL_OK, f)).resolves.toBeUndefined()
    expect(f).toHaveBeenCalledWith(URL_OK, { credentials: 'omit' })
  })
  it('rejects other services, HTML pages, bad addresses and network errors', async () => {
    await expect(pingScript(URL_OK, vi.fn().mockResolvedValue(json({ ok: true })))).rejects.toMatchObject({
      code: 'bad-response',
    })
    const html = vi.fn().mockImplementation(() => Promise.resolve(new Response('<html>Sign in</html>')))
    await expect(pingScript(URL_OK, html)).rejects.toMatchObject({ code: 'bad-response' })
    await expect(pingScript('https://example.com', vi.fn())).rejects.toMatchObject({ code: 'invalid-url' })
    await expect(pingScript(URL_OK, vi.fn().mockRejectedValue(new TypeError('x')))).rejects.toMatchObject({
      code: 'network',
    })
  })
})

describe('pushProgress', () => {
  const rows = [{ en: 'Tall', learning: false, learned: true }]
  const cfg = { url: URL_OK, token: ' secret ', gid: '42' }

  it('posts JSON as plain text (no CORS preflight) and returns the counts', async () => {
    const f = vi.fn().mockResolvedValue(json({ ok: true, updated: 3, unchanged: 1, missing: ['Zed'] }))
    const out = await pushProgress(cfg, rows, f)
    expect(out).toEqual({ updated: 3, unchanged: 1, missing: ['Zed'] })
    const [url, init] = f.mock.calls[0]
    expect(url).toBe(URL_OK)
    expect(init.method).toBe('POST')
    expect(init.headers['Content-Type']).toBe('text/plain;charset=utf-8')
    expect(init.credentials).toBe('omit')
    expect(JSON.parse(init.body)).toEqual({ version: 1, token: 'secret', gid: '42', rows })
  })
  it('validates input before sending anything', async () => {
    const f = vi.fn()
    await expect(pushProgress({ ...cfg, url: 'https://x.com' }, rows, f)).rejects.toMatchObject({
      code: 'invalid-url',
    })
    await expect(pushProgress({ ...cfg, token: '  ' }, rows, f)).rejects.toMatchObject({ code: 'no-token' })
    expect(f).not.toHaveBeenCalled()
  })
  it('maps script errors to codes', async () => {
    for (const code of ['unauthorized', 'columns-not-found', 'sheet-not-found', 'empty', 'server'] as const) {
      const f = vi.fn().mockResolvedValue(json({ ok: false, error: code }))
      await expect(pushProgress(cfg, rows, f)).rejects.toMatchObject({ code })
    }
    const unknown = vi.fn().mockResolvedValue(json({ ok: false, error: 'weird' }))
    await expect(pushProgress(cfg, rows, unknown)).rejects.toMatchObject({ code: 'bad-response' })
  })
  it('reports a network failure and a non-JSON answer', async () => {
    await expect(
      pushProgress(cfg, rows, vi.fn().mockRejectedValue(new TypeError('x'))),
    ).rejects.toBeInstanceOf(SyncError)
    const html = vi.fn().mockImplementation(() => Promise.resolve(new Response('<html>')))
    await expect(pushProgress(cfg, rows, html)).rejects.toMatchObject({ code: 'bad-response' })
  })
})
