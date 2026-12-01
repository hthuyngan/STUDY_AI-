import { afterEach, expect, test } from 'bun:test'
import { authenticatedFetch, login, logout } from '../src/auth'

// Transport-only tests: no network, real account, backend process or database calls.
const originalFetch = globalThis.fetch
const fixture = (accessToken: string) => ({ accessToken, tokenType: 'bearer', expiresIn: 900, user: { id: 'fixture-admin', email: null, displayName: null, role: 'admin', status: 'active', isDeleted: false } })
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } })
afterEach(() => { globalThis.fetch = originalFetch })

test('simultaneous 401 requests share refresh rotation and retry with the new Bearer token', async () => {
  let refreshes = 0
  let retries = 0
  globalThis.fetch = (async (url, init) => {
    if (String(url).endsWith('/login')) return json(fixture('access-before'))
    if (String(url).endsWith('/refresh')) { refreshes++; await new Promise(resolve => setTimeout(resolve, 5)); return json(fixture('access-after')) }
    const bearer = new Headers(init?.headers).get('Authorization')
    if (bearer === 'Bearer access-before') return json({}, 401)
    expect(bearer).toBe('Bearer access-after'); retries++
    return json({ ok: true })
  }) as typeof fetch
  await login('fixture@example.invalid', 'fixture-password')
  const results = await Promise.all([authenticatedFetch('/data-a', new AbortController().signal), authenticatedFetch('/data-b', new AbortController().signal)])
  expect(results.every(response => response.ok)).toBe(true)
  expect(refreshes).toBe(1); expect(retries).toBe(2)
})

test('403 authorization failure is not converted into a successful result or token refresh', async () => {
  let calls = 0
  globalThis.fetch = (async (url) => {
    if (String(url).endsWith('/login')) return json(fixture('valid-access'))
    calls++; return json({}, 403)
  }) as typeof fetch
  await login('fixture@example.invalid', 'fixture-password')
  expect((await authenticatedFetch('/admin-only', new AbortController().signal)).status).toBe(403)
  expect(calls).toBe(1)
})

test('failed refresh clears the access token and prevents later authenticated requests', async () => {
  let dataCalls = 0
  globalThis.fetch = (async url => {
    if (String(url).endsWith('/login')) return json(fixture('expired-access'))
    if (String(url).endsWith('/refresh')) return json({}, 401)
    dataCalls++; return json({}, 401)
  }) as typeof fetch
  await login('fixture@example.invalid', 'fixture-password')
  expect((await authenticatedFetch('/data', new AbortController().signal)).status).toBe(401)
  await expect(authenticatedFetch('/data', new AbortController().signal)).rejects.toThrow('Phiên đăng nhập đã hết hạn')
  expect(dataCalls).toBe(1)
})

test('logout during an in-flight refresh cannot resurrect a signed-out session', async () => {
  let release: (response: Response) => void = () => {}
  let reachedRefresh: () => void = () => {}
  const started = new Promise<void>(resolve => { reachedRefresh = resolve })
  globalThis.fetch = (async url => {
    if (String(url).endsWith('/login')) return json(fixture('old-access'))
    if (String(url).endsWith('/logout')) return json({})
    if (String(url).endsWith('/refresh')) { reachedRefresh(); return new Promise<Response>(resolve => { release = resolve }) }
    return json({}, 401)
  }) as typeof fetch
  await login('fixture@example.invalid', 'fixture-password')
  const request = authenticatedFetch('/data', new AbortController().signal)
  await started
  await logout()
  release(json(fixture('late-access')))
  await request
  await expect(authenticatedFetch('/data', new AbortController().signal)).rejects.toThrow('Phiên đăng nhập đã hết hạn')
})
