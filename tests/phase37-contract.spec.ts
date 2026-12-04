import { expect, test } from '@playwright/test'
import { captureEvidence } from './release-evidence'

function json(status: number, body: unknown) {
  return {
    status,
    contentType: 'application/json',
    headers: { 'cache-control': 'no-store' },
    body: JSON.stringify(body),
  }
}

const credential = (status: string) => ({
  id: 'cred-1',
  employeeId: 'emp-1',
  status,
  backupEligible: false,
  backedUp: false,
  createdAt: '2026-12-04T08:00:00.000Z',
})

const employeeSession = {
  user: { id: 'usr-1', fullName: 'Thandi Phiri', email: 'thandi@test.mw', phone: null },
  platformAdmin: false,
  memberships: [{
    organisationId: 'org-1', organisationSlug: 'chitsime', organisationName: 'Chitsime',
    role: 'employee', employeeId: 'emp-1', workplaceIds: ['wp-1'],
  }],
}

const ownerSession = {
  user: { id: 'usr-2', fullName: 'Linda Chirwa', email: 'linda@test.mw', phone: null },
  platformAdmin: false,
  memberships: [{
    organisationId: 'org-1', organisationSlug: 'chitsime', organisationName: 'Chitsime',
    role: 'owner', employeeId: 'emp-2', workplaceIds: ['wp-1'],
  }],
}

const workContext = {
  date: '2026-12-04',
  records: [],
  openSession: null,
  organisation: {
    id: 'org-1', slug: 'chitsime', name: 'Chitsime', timezone: 'Africa/Blantyre',
    pinLength: 5, allowPinEntry: true, attendanceSecurity: 'required',
  },
  employee: {
    id: 'emp-1', organisationId: 'org-1', membershipId: 'mem-1', employeeCode: 'E-1',
    fullName: 'Thandi Phiri', email: 'thandi@test.mw', phone: null, position: 'Clerk',
    role: 'employee', employmentStartDate: '2026-11-01', employmentEndDate: null,
    status: 'active', createdAt: '2026-11-01T08:00:00Z', updatedAt: '2026-11-01T08:00:00Z',
    workplaceId: 'wp-1', scheduleId: 'sch-1', supervisedWorkplaceIds: [],
  },
  workplace: null,
  schedule: null,
}

async function mockEmployeeApi(page: import('@playwright/test').Page, credentials: unknown[]) {
  await page.route('**/api/v1/**', (route) => {
    const path = new URL(route.request().url()).pathname.replace('/api/v1', '')
    if (path === '/auth/me') return route.fulfill(json(200, employeeSession))
    if (path === '/organisations/chitsime/attendance/me/today') return route.fulfill(json(200, workContext))
    if (path === '/organisations/chitsime/attendance/security/me') return route.fulfill(json(200, credentials))
    if (path === '/organisations/chitsime/attendance/me/history' || path === '/organisations/chitsime/corrections/me') {
      return route.fulfill(json(200, []))
    }
    return route.fulfill(json(200, []))
  })
}

test('employee registration status is read from the backend, not local state', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('credentialId', 'previously-used-key'))
  await mockEmployeeApi(page, [])
  await page.goto('/employee/clock')
  await expect(page.getByRole('heading', { name: 'Register your attendance device' })).toBeVisible()
  await expect(page.getByText('Register the device you intend to use for attendance with your employer')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Register attendance credential' })).toBeVisible()
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 850 })
    await page.locator('#attendance-registration').scrollIntoViewIfNeeded()
    await captureEvidence(page, 'employee-registration')
  }
  await expect(page.getByText(/Your account has an approved attendance credential/)).toHaveCount(0)
})

test('pending registration blocks attendance and does not offer a second registration', async ({ page }) => {
  await mockEmployeeApi(page, [credential('pending')])
  await page.goto('/employee/clock')
  await expect(page.getByText('Registration awaiting employer approval.')).toBeVisible()
  await expect(page.getByRole('button', { name: /Register attendance credential/ })).toHaveCount(0)
})

test('approved credential remains approved after local storage is cleared', async ({ page }) => {
  await mockEmployeeApi(page, [credential('approved')])
  await page.goto('/employee/clock')
  await expect(page.getByText(/Your account has an approved attendance credential/)).toBeVisible()
  await expect(page.getByRole('button', { name: /Register attendance credential|Register replacement/ })).toHaveCount(0)
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await expect(page.getByText(/Your account has an approved attendance credential/)).toBeVisible()
})

test('revoked credential offers replacement registration and a separate attendance exception', async ({ page }) => {
  await mockEmployeeApi(page, [credential('revoked')])
  await page.goto('/employee/clock')
  await expect(page.getByText('Your previous credential is no longer active.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Register replacement credential' })).toBeVisible()
  await expect(page.getByRole('link', { name: /Request an attendance exception/ })).toBeVisible()
})

test('device registration uses WebAuthn and submits only the verified response', async ({ page }) => {
  const posts: { path: string; body?: unknown }[] = []
  let registered = false
  await page.addInitScript(() => {
    class FakeAttestationResponse {
      clientDataJSON = new Uint8Array([4]).buffer
      attestationObject = new Uint8Array([5, 6]).buffer
    }
    class FakePublicKeyCredential {
      rawId = new Uint8Array([1, 2, 3]).buffer
      response = new FakeAttestationResponse()
    }
    Object.defineProperty(window, 'PublicKeyCredential', { configurable: true, value: FakePublicKeyCredential })
    Object.defineProperty(window, 'AuthenticatorAttestationResponse', { configurable: true, value: FakeAttestationResponse })
    Object.defineProperty(navigator, 'credentials', { configurable: true, value: {
      create: async () => new FakePublicKeyCredential(),
    } })
  })
  await page.route('**/api/v1/**', (route) => {
    const req = route.request()
    const path = new URL(req.url()).pathname.replace('/api/v1', '')
    if (path.startsWith('/organisations/chitsime/attendance/security/registration')) {
      posts.push({ path, body: req.method() === 'POST' && path.endsWith('/registration') ? req.postDataJSON() : undefined })
      if (path.endsWith('/options')) return route.fulfill(json(201, {
        challenge: 'AQID', timeout: 60000,
        rp: { name: 'Nthawi', id: 'localhost' },
        user: { name: 'thandi@test.mw', id: 'AQID', displayName: 'Thandi Phiri' },
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }],
        attestation: 'none', authenticatorSelection: { userVerification: 'required' }, excludeCredentials: [],
      }))
      if (path.endsWith('/registration')) registered = true
      return route.fulfill(json(201, credential('pending')))
    }
    if (path === '/organisations/chitsime/attendance/security/me') {
      return route.fulfill(json(200, registered ? [credential('pending')] : []))
    }
    return mockEmployeeApiRoute(route, path)
  })
  await page.goto('/employee/clock')
  await page.getByRole('button', { name: 'Register attendance credential' }).click()
  await expect.poll(() => posts.length).toBe(2)
  expect(posts.map((post) => post.path)).toEqual([
    '/organisations/chitsime/attendance/security/registration/options',
    '/organisations/chitsime/attendance/security/registration',
  ])
  expect(posts[1].body).toMatchObject({ id: expect.any(String), clientDataJSON: expect.any(String), attestationObject: expect.any(String) })
  await expect(page.getByText('Registration awaiting employer approval.')).toBeVisible()
})

test('cancelled user verification shows a natural message and does not submit a credential', async ({ page }) => {
  let submits = 0
  await page.addInitScript(() => {
    class FakeAttestationResponse {}
    class FakePublicKeyCredential { response = new FakeAttestationResponse() }
    Object.defineProperty(window, 'PublicKeyCredential', { configurable: true, value: FakePublicKeyCredential })
    Object.defineProperty(window, 'AuthenticatorAttestationResponse', { configurable: true, value: FakeAttestationResponse })
    Object.defineProperty(navigator, 'credentials', { configurable: true, value: {
      create: async () => { throw new DOMException('User cancelled', 'AbortError') },
    } })
  })
  await page.route('**/api/v1/**', (route) => {
    const path = new URL(route.request().url()).pathname.replace('/api/v1', '')
    if (path === '/organisations/chitsime/attendance/security/registration') submits += 1
    return mockEmployeeApiRoute(route, path)
  })
  await page.goto('/employee/clock')
  await page.getByRole('button', { name: 'Register attendance credential' }).click()
  await expect(page.getByText('Device verification was cancelled.')).toBeVisible()
  expect(submits).toBe(0)
})

async function mockEmployeeApiRoute(
  route: import('@playwright/test').Route,
  path: string,
) {
  if (path === '/auth/me') return route.fulfill(json(200, employeeSession))
  if (path === '/organisations/chitsime/attendance/me/today') return route.fulfill(json(200, workContext))
  if (path === '/organisations/chitsime/attendance/security/me') return route.fulfill(json(200, []))
  if (path === '/organisations/chitsime/attendance/security/registration/options') return route.fulfill(json(201, {
    challenge: 'AQID', timeout: 60000,
    rp: { name: 'Nthawi', id: 'localhost' },
    user: { name: 'thandi@test.mw', id: 'AQID', displayName: 'Thandi Phiri' },
    pubKeyCredParams: [{ type: 'public-key', alg: -7 }],
    attestation: 'none', authenticatorSelection: { userVerification: 'required' }, excludeCredentials: [],
  }))
  return route.fulfill(json(200, []))
}

async function mockOwnerApi(page: import('@playwright/test').Page, review: (decision: string) => void) {
  await page.route('**/api/v1/**', (route) => {
    const req = route.request()
    const path = new URL(req.url()).pathname.replace('/api/v1', '')
    if (path === '/auth/me') return route.fulfill(json(200, ownerSession))
    if (path === '/organisations/chitsime') return route.fulfill(json(200, {
      id: 'org-1', slug: 'chitsime', name: 'Chitsime', businessType: null,
      contactEmail: 'hello@test.mw', contactPhone: null, timezone: 'Africa/Blantyre',
      currency: 'MWK', country: 'Malawi', industry: 'Retail', logoKey: null, status: 'active',
      onboardingCompletedAt: '2026-11-01T08:00:00Z', onboardingStep: 'done',
      attendanceSecurity: 'required', createdAt: '2026-11-01T08:00:00Z',
      updatedAt: '2026-11-01T08:00:00Z',
      settings: {
        pinLength: 5, allowPinEntry: true, minGpsAccuracyMeters: 50,
        notifyLateArrivals: true, notifyMissedCheckouts: true,
        notifyCorrectionRequests: true, dailySummaryEmail: false,
      },
    }))
    if (path === '/organisations/chitsime/employees') return route.fulfill(json(200, [
      {
        id: 'emp-1', organisationId: 'org-1', membershipId: 'mem-1', employeeCode: 'E-1',
        fullName: 'Thandi Phiri', email: 'thandi@test.mw', phone: null, position: 'Clerk',
        role: 'employee', employmentStartDate: '2026-11-01', employmentEndDate: null,
        status: 'active', createdAt: '2026-11-01T08:00:00Z', updatedAt: '2026-11-01T08:00:00Z',
        workplaceId: 'wp-1', scheduleId: 'sch-1', supervisedWorkplaceIds: [],
      },
      {
        id: 'emp-3', organisationId: 'org-1', membershipId: 'mem-3', employeeCode: 'E-3',
        fullName: 'Chisomo Banda', email: 'chisomo@test.mw', phone: null, position: 'Clerk',
        role: 'employee', employmentStartDate: '2026-11-01', employmentEndDate: null,
        status: 'active', createdAt: '2026-11-01T08:00:00Z', updatedAt: '2026-11-01T08:00:00Z',
        workplaceId: 'wp-1', scheduleId: 'sch-1', supervisedWorkplaceIds: [],
      },
      {
        id: 'emp-4', organisationId: 'org-1', membershipId: 'mem-4', employeeCode: 'E-4',
        fullName: 'Zikomo Mwale', email: 'zikomo@test.mw', phone: null, position: 'Clerk',
        role: 'employee', employmentStartDate: '2026-11-01', employmentEndDate: null,
        status: 'active', createdAt: '2026-11-01T08:00:00Z', updatedAt: '2026-11-01T08:00:00Z',
        workplaceId: 'wp-1', scheduleId: 'sch-1', supervisedWorkplaceIds: [],
      },
    ]))
    if (path === '/organisations/chitsime/attendance/security/credentials') {
      return route.fulfill(json(200, [credential('pending'), { ...credential('approved'), id: 'cred-2', employeeId: 'emp-3' }]))
    }
    if (path === '/organisations/chitsime/attendance/security/indicators') return route.fulfill(json(200, []))
    if (path.match(/\/attendance\/security\/credentials\/[^/]+\/review$/)) {
      review(req.postDataJSON().decision)
      return route.fulfill(json(201, credential(req.postDataJSON().decision === 'reject' ? 'rejected' : 'approved')))
    }
    return route.fulfill(json(200, []))
  })
}

test('employer registration management shows live statuses and accessible compact actions', async ({ page }) => {
  await mockOwnerApi(page, () => {})
  await page.setViewportSize({ width: 320, height: 800 })
  await page.goto('/workspace/chitsime/settings')
  await expect(page.getByRole('heading', { name: 'Registration management' })).toBeVisible()
  const table = page.locator('.review-table')
  await expect(table.getByText('Pending')).toBeVisible()
  await expect(table.getByText('Approved')).toBeVisible()
  await expect(table.getByText('Unregistered')).toBeVisible()

  for (const name of ['Approve registration', 'Reject registration', 'Revoke credential', 'View registration details']) {
    const button = table.getByRole('button', { name }).first()
    await expect(button, name).toBeVisible()
    await expect(button, name).toHaveAttribute('title', name)
    const box = await button.boundingBox()
    expect(box, name).not.toBeNull()
    expect(box!.width, name).toBeGreaterThanOrEqual(44)
    expect(box!.height, name).toBeGreaterThanOrEqual(44)
  }
  const overflow = await page.evaluate(() => {
    const viewport = innerWidth
    return Array.from(document.querySelectorAll('body *'))
      .filter((element) => !element.closest('.table-scroll'))
      .filter((element) => element.getBoundingClientRect().right > viewport)
      .map((element) => `${element.tagName}.${element.getAttribute('class') ?? ''}`)
      .slice(0, 12)
  })
  expect(overflow, JSON.stringify(overflow)).toEqual([])
  for (const width of [320, 360, 390, 414, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 850 })
    const layout = await page.evaluate(() => ({
      width: document.documentElement.scrollWidth,
      offenders: [...document.querySelectorAll('body *')].filter(el => !el.closest('.table-scroll') &&
        el.getBoundingClientRect().right > innerWidth).slice(0, 10).map(el => `${el.tagName}.${el.className}`),
    }))
    expect(layout.width, `${width}px ${JSON.stringify(layout)}`).toBeLessThanOrEqual(width)
    if (width === 390 || width === 1440) {
      await table.getByRole('button', { name: 'Approve registration' }).scrollIntoViewIfNeeded()
      await captureEvidence(page, 'employer-review')
    }
  }
})

test('employer approval confirms identity and cannot be submitted twice', async ({ page }) => {
  const decisions: string[] = []
  await mockOwnerApi(page, (decision) => decisions.push(decision))
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/workspace/chitsime/settings')
  const table = page.locator('.review-table')
  await table.getByRole('button', { name: 'Approve registration' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByText(/Confirm that you verified Thandi Phiri.s identity/)).toBeVisible()
  await dialog.evaluate((element) => {
    const button = element.querySelector('button.btn.primary') as HTMLButtonElement
    button.click()
    button.click()
  })
  await expect.poll(() => decisions.length).toBe(1)
  expect(decisions).toEqual(['approve'])
  await expect(page.getByText('Registration approved')).toBeVisible()
})

test('registration details disclose only backend-provided fields', async ({ page }) => {
  await mockOwnerApi(page, () => {})
  await page.goto('/workspace/chitsime/settings')
  await page.locator('.review-table').getByRole('button', { name: 'View registration details' }).first().click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByText('Thandi Phiri')).toBeVisible()
  await expect(dialog.getByText('Non-backup credential')).toBeVisible()
  await expect(dialog.getByText(/Approval time and last successful verification are unavailable/)).toBeVisible()
  await expect(dialog.getByText(/cannot identify a particular phone/)).toBeVisible()
})

test('rejecting a registration requires a confirmed employer decision', async ({ page }) => {
  const decisions: string[] = []
  await mockOwnerApi(page, decision => decisions.push(decision))
  await page.goto('/workspace/chitsime/settings')
  const reject = page.locator('.review-table').getByRole('button', { name: 'Reject registration' })
  await reject.click()
  await page.keyboard.press('Escape')
  expect(decisions).toEqual([])
  await reject.click()
  await page.getByRole('dialog').getByRole('button', { name: 'Reject registration' }).click()
  await expect(page.getByText('Registration rejected', { exact: true })).toBeVisible()
  expect(decisions).toEqual(['reject'])
})
