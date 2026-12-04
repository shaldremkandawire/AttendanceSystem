import { expect, test } from '@playwright/test'

function json(status: number, body: unknown, headers: Record<string, string> = {}) {
  return {
    status,
    contentType: 'application/json',
    headers: { 'cache-control': 'no-store', ...headers },
    body: JSON.stringify(body),
  }
}

test('dedicated admin origin requires TOTP, restores its isolated session, and signs out', async ({
  page,
  request,
}) => {
  let authenticated = false
  let loginPayload: Record<string, unknown> | null = null
  let logoutCalls = 0
  const admin = { id: 'adm-1', fullName: 'Platform Ops', email: 'ops@nthawi.test', phone: null }

  await page.route('**/api/v1/**', async (route) => {
    const req = route.request()
    const path = new URL(req.url()).pathname.replace('/api/v1', '')

    if (path === '/platform/auth/me') {
      return authenticated
        ? route.fulfill(json(200, admin))
        : route.fulfill(json(401, {
            success: false,
            error: { code: 'UNAUTHENTICATED', message: 'Sign-in failed.' },
            message: 'Sign-in failed.',
          }))
    }
    if (path === '/platform/auth/login' && req.method() === 'POST') {
      loginPayload = req.postDataJSON() as Record<string, unknown>
      expect(req.headers()['x-nthawi-request']).toBe('1')
      expect(req.headers()['x-nthawi-client']).toBe('36.1')
      authenticated = loginPayload.otp === '654321'
      return authenticated
        ? route.fulfill(json(200, admin, {
            'set-cookie': 'ws_admin_session=isolated; Path=/api/v1/platform; HttpOnly; SameSite=Strict',
          }))
        : route.fulfill(json(401, {
            success: false,
            error: { code: 'UNAUTHENTICATED', message: 'Sign-in failed.' },
            message: 'Sign-in failed.',
          }))
    }
    if (path === '/platform/auth/logout' && req.method() === 'POST') {
      logoutCalls += 1
      authenticated = false
      return route.fulfill({ status: 204, headers: {
        'cache-control': 'no-store',
        'set-cookie': 'ws_admin_session=; Path=/api/v1/platform; HttpOnly; SameSite=Strict; Max-Age=0',
      } })
    }
    if (path === '/platform/organisations' || path === '/platform/payments' || path === '/plans') {
      return route.fulfill(json(200, []))
    }
    if (path === '/platform/health') {
      return route.fulfill(json(200, { checkedAt: '2026-12-04T08:00:00Z', services: [] }))
    }
    return route.fulfill(json(404, {
      success: false,
      error: { code: 'NOT_FOUND', message: 'Not found.' },
      message: 'Not found.',
    }))
  })

  await page.goto('/')
  await expect(page).toHaveURL(/\/admin\/sign-in$/)
  await expect(page.getByRole('heading', { name: 'Super Admin sign in' })).toBeVisible()
  const otp = page.getByLabel('Authenticator code')
  await expect(otp).toHaveAttribute('required', '')
  await page.getByLabel('Email address').fill('ops@nthawi.test')
  await page.getByLabel('Password').fill('very-secure-passphrase')
  await otp.fill('654321')
  await page.getByRole('button', { name: 'Sign in' }).click()

  await expect(page).toHaveURL(/\/platform\/dashboard$/)
  expect(loginPayload).toEqual({
    email: 'ops@nthawi.test',
    password: 'very-secure-passphrase',
    otp: '654321',
  })
  await expect(page.getByRole('heading', { name: 'Platform overview' })).toBeVisible()
  for (const width of [320, 360, 390, 414, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 850 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
  const adminCookie = (await page.context().cookies()).find((cookie) => cookie.name === 'ws_admin_session')
  expect(adminCookie).toMatchObject({ httpOnly: true, path: '/api/v1/platform' })
  expect(await page.evaluate(() => document.cookie)).not.toContain('ws_admin_session')

  await page.reload()
  await expect(page.getByRole('heading', { name: 'Platform overview' })).toBeVisible()
  await page.getByLabel('Account menu').click()
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page).toHaveURL(/\/admin\/sign-in$/)
  expect(logoutCalls).toBe(1)

  const ordinaryTenantRoute = await request.get('/api/v1/organisations')
  expect(ordinaryTenantRoute.status()).toBe(404)
  const wrongOrigin = await request.post('/api/v1/platform/auth/login', {
    headers: {
      origin: 'https://untrusted.example',
      'x-nthawi-request': '1',
      'x-nthawi-client': '36.1',
      'content-type': 'application/json',
    },
    data: { email: admin.email, password: 'password', otp: '654321' },
  })
  expect(wrongOrigin.status()).toBe(403)
})
