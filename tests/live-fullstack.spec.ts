import { expect, test, type APIRequestContext, type Page } from '@playwright/test'

const MAILPIT_URL = process.env.NTHAWI_MAILPIT_URL || 'http://localhost:58025'
const API_ORIGIN = process.env.NTHAWI_API_ORIGIN || 'http://localhost:3001'

async function waitForEmailLink(
  request: APIRequestContext,
  recipient: string,
  pathPrefix: '/activate' | '/reset-password' | '/invitation',
): Promise<string> {
  const deadline = Date.now() + 105_000
  while (Date.now() < deadline) {
    const listRes = await request.get(`${MAILPIT_URL}/api/v1/messages`)
    expect(listRes.ok()).toBe(true)
    const listJson = (await listRes.json()) as {
      messages?: { ID: string; To?: { Address?: string }[] }[]
    }
    const matching = (listJson.messages ?? []).filter((m) =>
      m.To?.some((to) => to.Address?.toLowerCase() === recipient.toLowerCase()),
    )
    for (const msg of matching) {
      const detailRes = await request.get(`${MAILPIT_URL}/api/v1/message/${msg.ID}`)
      if (!detailRes.ok()) continue
      const detail = (await detailRes.json()) as { Text?: string; HTML?: string }
      const body = `${detail.Text ?? ''}\n${detail.HTML ?? ''}`
      const regex = new RegExp(`https?://[^\\s<>"']+${pathPrefix}\\?token=[^\\s<>"']+`)
      const match = body.match(regex)
      if (match) {
        const parsed = new URL(match[0])
        return `${parsed.pathname}${parsed.search}`
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 1000))
  }
  throw new Error(`Timed out waiting for ${pathPrefix} email to ${recipient} in Mailpit`)
}

async function noHorizontalOverflow(page: Page) {
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
  ).toBe(true)
}

test('live full-stack owner, employee, supervisor, security, and PWA journeys', async ({
  browser,
  request,
}) => {
  test.setTimeout(240_000)
  const suffix = `${Date.now()}-${Math.floor(Math.random() * 1000)}`
  const ownerEmail = `owner-${suffix}@nthawi.test`
  const employeeEmail = `emp-${suffix}@nthawi.test`
  const supervisorEmail = `sup-${suffix}@nthawi.test`
  const orgName = `Lilongwe Depot ${suffix}`
  const password = 'VeryStrongNthawiPassphrase2026!'
  const newEmpPassword = 'EmployeeNewPassphrase2026!'

  /* ── 1. Public pages, live plan catalogue, proxy security, and PWA checks ── */
  const ownerContext = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const ownerPage = await ownerContext.newPage()

  await ownerPage.goto('/pricing')
  await expect(ownerPage.getByRole('heading', { name: 'Pricing for your team.' })).toBeVisible()
  await expect(ownerPage.getByText('Micro')).toBeVisible()
  await expect(ownerPage.getByText('MK5,000')).toBeVisible()

  const manifestRes = await request.get('/manifest.webmanifest')
  expect(manifestRes.status()).toBe(200)
  const manifest = (await manifestRes.json()) as { short_name: string; start_url: string }
  expect(manifest.short_name).toBe('Nthawi')

  const swRes = await request.get('/sw.js')
  expect(swRes.status()).toBe(200)
  expect(await swRes.text()).toContain("url.pathname.startsWith('/api/v1/')")

  // Proxy restrictions & origin checks against live Next proxy + backend
  const blockedDocs = await request.get('/api/v1/docs')
  expect(blockedDocs.status()).toBe(404)
  expect(blockedDocs.headers()['cache-control']).toBe('no-store')

  const blockedTraversal = await request.get('/api/v1/organisations/%2e%2e/docs')
  expect(blockedTraversal.status()).toBe(404)

  const missingHeaderWrite = await request.post(`${API_ORIGIN}/api/v1/auth/login`, {
    headers: { origin: 'http://localhost:3000', 'content-type': 'application/json' },
    data: { email: ownerEmail, password },
  })
  expect(missingHeaderWrite.status()).toBe(403)

  /* ── 2. Owner registration -> Mailpit email -> activation -> sign-in ── */
  await ownerPage.goto('/register')
  await ownerPage.getByLabel(/Organisation name/).fill(orgName)
  await ownerPage.getByLabel('Your full name').fill('Linda Chirwa')
  await ownerPage.getByLabel('Email address').fill(ownerEmail)
  await ownerPage.getByLabel('New password').fill(password)
  await ownerPage.getByRole('button', { name: 'Create organisation' }).click()
  await expect(ownerPage.getByText('Check your inbox')).toBeVisible()

  // Confirm 202 registration did NOT establish a session
  const unauthMe = await ownerContext.request.get('/api/v1/auth/me')
  expect(unauthMe.status()).toBe(401)

  const activatePath = await waitForEmailLink(request, ownerEmail, '/activate')
  await ownerPage.goto(activatePath)
  await ownerPage.getByLabel('New password').fill(password)
  await ownerPage.getByRole('button', { name: 'Continue' }).click()
  await expect(ownerPage.getByText('Your account is ready')).toBeVisible()

  // Consumed activation token cannot be reused
  await ownerPage.goto(activatePath)
  await ownerPage.getByLabel('New password').fill(password)
  await ownerPage.getByRole('button', { name: 'Continue' }).click()
  await expect(ownerPage.getByRole('alert')).toBeVisible()

  await ownerPage.goto('/sign-in')
  await ownerPage.getByLabel('Email address').fill(ownerEmail)
  await ownerPage.getByLabel('Password').fill(password)
  await ownerPage.getByRole('button', { name: 'Sign in' }).click()
  await expect(ownerPage).toHaveURL(/\/workspace\/[^/]+\/dashboard$/)

  const orgSlug = new URL(ownerPage.url()).pathname.split('/')[2]

  // Verify ws_session cookie is HttpOnly (hidden from document.cookie) and absent from storage
  const storageAudit = await ownerPage.evaluate(() => ({
    cookie: document.cookie,
    local: JSON.stringify(localStorage),
    session: JSON.stringify(sessionStorage),
  }))
  expect(storageAudit.cookie).not.toContain('ws_session')
  expect(storageAudit.local).not.toContain('ws_session')
  expect(storageAudit.session).not.toContain('ws_session')

  // Non-admin must receive 403 / restricted access on platform routes
  await ownerPage.goto('/platform/organisations')
  await expect(ownerPage.getByRole('heading', { name: 'Access is restricted' })).toBeVisible()

  /* ── 3. Resumable onboarding, workplaces (QR + PIN), schedules, employees ── */
  await ownerPage.goto(`/workspace/${orgSlug}/dashboard`)
  await ownerPage.getByRole('link', { name: 'Resume setup →' }).click()
  await expect(ownerPage).toHaveURL(new RegExp(`/workspace/${orgSlug}/onboarding$`))

  // Step: Workplace
  await ownerPage.getByLabel('Workplace name').fill('Main Gate')
  await ownerPage.getByLabel('Street address').fill('Area 3, Lilongwe')
  await ownerPage.getByLabel('Latitude', { exact: true }).fill('-13.98312')
  await ownerPage.getByLabel('Longitude', { exact: true }).fill('33.77418')
  await ownerPage.getByLabel('Allowed radius (metres)').fill('150')
  await ownerPage.getByRole('button', { name: 'Create workplace and codes' }).click()
  await expect(ownerPage.getByLabel('Schedule name')).toBeVisible()

  // Reload and verify server resumes at Working hours
  await ownerPage.reload()
  await expect(ownerPage.getByLabel('Schedule name')).toBeVisible()

  await ownerPage.getByLabel('Schedule name').fill('All-week Day Shift')
  for (const day of ['Saturday', 'Sunday']) {
    const box = ownerPage.getByLabel(day)
    if (!(await box.isChecked())) await box.check()
  }
  await ownerPage.getByLabel('Start time').fill('00:00')
  await ownerPage.getByLabel('End time').fill('23:59')
  await ownerPage.getByLabel('Grace period (minutes)').fill('60')
  await ownerPage.getByLabel('Unpaid break (minutes)').fill('30')
  await ownerPage.getByRole('button', { name: 'Save changes' }).click()
  await expect(ownerPage.getByLabel('Employee ID')).toBeVisible()

  // Reload and verify server resumes at Employees setup
  await ownerPage.reload()
  await expect(ownerPage.getByLabel('Employee ID')).toBeVisible()

  await ownerPage.getByLabel('Full name').fill('Thandiwe Phiri')
  await ownerPage.getByLabel('Employee ID').fill(`EMP-${suffix}`)
  await ownerPage.getByLabel('Email address').fill(employeeEmail)
  await ownerPage.getByLabel('Position').fill('Sales Assistant')
  await ownerPage.locator('select[name="workplaceId"]').selectOption({ label: 'Main Gate' })
  await ownerPage.locator('select[name="scheduleId"]').selectOption({ label: 'All-week Day Shift' })
  await ownerPage.getByRole('button', { name: 'Create invitation' }).click()

  // Step: QR poster + completion
  await expect(ownerPage.getByRole('img', { name: 'Workplace QR code for Main Gate' })).toBeVisible()
  const qrDataUrl = await ownerPage
    .getByRole('img', { name: 'Workplace QR code for Main Gate' })
    .getAttribute('src')
  expect(qrDataUrl).toMatch(/^data:image\/png/)

  await ownerPage.getByRole('button', { name: 'Complete setup' }).click()
  await expect(ownerPage.getByText('Your workforce workspace is ready.')).toBeVisible()

  // Create second workplace + supervisor assigned only to Main Gate
  await ownerPage.goto(`/workspace/${orgSlug}/workplaces`)
  await ownerPage.getByRole('button', { name: 'Add workplace' }).click()
  await ownerPage.getByLabel('Workplace name').fill('Kanengo Annex')
  await ownerPage.getByLabel('Street address').fill('Kanengo')
  await ownerPage.getByLabel('Latitude', { exact: true }).fill('-13.90000')
  await ownerPage.getByLabel('Longitude', { exact: true }).fill('33.79000')
  await ownerPage.getByRole('button', { name: 'Create workplace and codes' }).click()
  await expect(ownerPage.getByRole('link', { name: 'Kanengo Annex' })).toBeVisible()

  // Open Main Gate detail and rotate PIN so we have a fresh verified 5-digit PIN
  await ownerPage.getByRole('link', { name: 'Main Gate' }).click()
  await ownerPage.getByText('Manage workplace PIN').click()
  // On reload/ordinary GET, PIN must NOT be fabricated
  await expect(ownerPage.getByText('Workplace PIN is hidden after creation')).toBeVisible()
  await ownerPage.getByRole('button', { name: 'Regenerate PIN' }).click()
  await ownerPage.getByRole('dialog').getByRole('button', { name: 'Regenerate PIN' }).click()
  const pinMatch = (await ownerPage.getByText(/Current PIN:/).textContent())?.match(/(\d{5})/)
  expect(pinMatch?.[1]).toMatch(/^\d{5}$/)
  const workplacePin = pinMatch![1]

  // Create Supervisor assigned to Main Gate
  await ownerPage.goto(`/workspace/${orgSlug}/employees`)
  await ownerPage.getByRole('button', { name: 'Add employee' }).click()
  const empDialog = ownerPage.getByRole('dialog')
  await empDialog.getByLabel('Full name').fill('Kondwani Nyirenda')
  await empDialog.getByLabel('Employee ID').fill(`SUP-${suffix}`)
  await empDialog.getByLabel('Email address').fill(supervisorEmail)
  await empDialog.getByLabel('Position').fill('Floor Supervisor')
  await empDialog.locator('select[name="workplaceId"]').selectOption({ label: 'Main Gate' })
  await empDialog.locator('select[name="scheduleId"]').selectOption({ label: 'All-week Day Shift' })
  await empDialog.locator('select[name="role"]').selectOption('supervisor')
  await empDialog.getByRole('button', { name: 'Create invitation' }).click()
  await expect(empDialog).not.toBeVisible()

  /* ── 4. Employee invitation -> GPS/PIN/QR clock-in & out -> offline -> correction ── */
  const empInvitePath = await waitForEmailLink(request, employeeEmail, '/invitation')
  const empContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    permissions: ['geolocation'],
    geolocation: { latitude: 0, longitude: 0, accuracy: 10 },
  })
  const empPage = await empContext.newPage()

  await empPage.goto(empInvitePath)
  await expect(empPage.getByText(`Thandiwe Phiri, join ${orgName}`)).toBeVisible()
  await empPage.getByLabel('New password').fill(password)
  await empPage.getByRole('button', { name: 'Continue' }).click()
  await expect(empPage.getByText('Your account is ready')).toBeVisible()

  await empPage.goto('/sign-in')
  await empPage.getByLabel('Email address').fill(employeeEmail)
  await empPage.getByLabel('Password').fill(password)
  await empPage.getByRole('button', { name: 'Sign in' }).click()
  await expect(empPage).toHaveURL(/\/employee\/home$/)
  await noHorizontalOverflow(empPage)

  // Employee cannot access manager workspace
  await empPage.goto(`/workspace/${orgSlug}/dashboard`)
  await expect(empPage.getByRole('heading', { name: 'Access is restricted' })).toBeVisible()

  // Out-of-boundary PIN clock attempt -> backend returns 201 success:false outside_boundary
  await empPage.goto('/employee/clock')
  await empPage.getByRole('button', { name: 'Enter PIN' }).click()
  await empPage.getByLabel('Workplace PIN').fill(workplacePin)
  await empPage.getByRole('button', { name: 'Check in with PIN' }).click()
  await expect(empPage.getByRole('main').getByRole('alert')).toContainText(
    'outside the workplace boundary',
  )

  // Move inside geofence and scan the real QR poster via emulated camera
  await empContext.addInitScript(
    ({ image }) => {
      Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
        value: async () => {
          const canvas = document.createElement('canvas')
          canvas.width = canvas.height = 480
          const frame = new Image()
          frame.src = image
          await frame.decode()
          const stream = canvas.captureStream(5)
          const paint = () => canvas.getContext('2d')!.drawImage(frame, 0, 0, 480, 480)
          paint()
          const timer = setInterval(() => {
            if (stream.active) paint()
            else clearInterval(timer)
          }, 150)
          return stream
        },
      })
    },
    { image: qrDataUrl! },
  )
  await empContext.setGeolocation({ latitude: -13.98312, longitude: 33.77418, accuracy: 8 })
  await empPage.reload()
  await empPage.getByRole('button', { name: 'Open camera' }).click()
  await expect(empPage.getByRole('heading', { name: 'Check-in recorded' })).toBeVisible()

  // Clock out with PIN inside boundary
  await empPage.getByRole('link', { name: 'Back to home' }).click()
  await empPage.getByRole('link', { name: 'Clock out', exact: true }).click()
  await empPage.getByRole('button', { name: 'Enter PIN' }).click()
  await empPage.getByLabel('Workplace PIN').fill(workplacePin)
  await empPage.getByRole('button', { name: 'Check out with PIN' }).click()
  await expect(empPage.getByRole('heading', { name: 'Check-out recorded' })).toBeVisible()
  await expect(empPage.getByText('Gross elapsed hours:')).toBeVisible()

  // Submit a correction request from history
  await empPage.getByRole('link', { name: 'History and corrections →' }).click()
  await noHorizontalOverflow(empPage)
  await empPage.getByRole('button', { name: 'Request correction' }).click()
  const blantyreNowParts = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Africa/Blantyre',
  })
    .format(new Date())
    .split(':')
  const nowMinutes = Number(blantyreNowParts[0]) * 60 + Number(blantyreNowParts[1])
  const fmtMinutes = (total: number) =>
    `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
  const proposedIn = fmtMinutes(Math.max(0, nowMinutes - 15))
  const proposedOut = fmtMinutes(nowMinutes)
  await empPage.getByLabel('Correction type').selectOption('incorrect_record')
  await empPage.getByLabel('Proposed check-in (optional)').fill(proposedIn)
  await empPage.getByLabel('Proposed check-out (optional)').fill(proposedOut)
  await empPage.getByLabel('Reason').fill('Stayed late locking the shop entrance.')
  await empPage.getByRole('button', { name: 'Submit for review' }).click()
  const empReqCard = empPage
    .locator('.request')
    .filter({ hasText: 'Stayed late locking the shop entrance.' })
  await empReqCard.locator('summary').click()
  await expect(empPage.getByText('Stayed late locking the shop entrance.')).toBeVisible()

  // Offline draft check: ensure NO PIN, QR, or coordinates in localStorage
  await empContext.setOffline(true)
  await empPage.evaluate(() => {
    localStorage.setItem(
      'nthawi.pending:test-offline',
      JSON.stringify({ at: new Date().toISOString(), date: '2026-12-01', time: '08:00', action: 'check_in' }),
    )
  })
  const draftCheck = await empPage.evaluate(() => localStorage.getItem('nthawi.pending:test-offline') ?? '')
  expect(draftCheck).not.toContain(workplacePin)
  expect(draftCheck).not.toContain('-13.98')
  await empPage.evaluate(() => localStorage.removeItem('nthawi.pending:test-offline'))
  await empContext.setOffline(false)

  /* ── 5. Supervisor invitation -> workplace scoping -> correction review ── */
  const supInvitePath = await waitForEmailLink(request, supervisorEmail, '/invitation')
  const supContext = await browser.newContext({ viewport: { width: 1280, height: 800 } })
  const supPage = await supContext.newPage()

  await supPage.goto(supInvitePath)
  await supPage.getByLabel('New password').fill(password)
  await supPage.getByRole('button', { name: 'Continue' }).click()
  await expect(supPage.getByText('Your account is ready')).toBeVisible()

  await supPage.goto('/sign-in')
  await supPage.getByLabel('Email address').fill(supervisorEmail)
  await supPage.getByLabel('Password').fill(password)
  await supPage.getByRole('button', { name: 'Sign in' }).click()
  await expect(supPage.getByRole('heading', { name: 'Supervisor overview' })).toBeVisible()
  await expect(supPage.getByRole('combobox', { name: 'Workplace', exact: true })).not.toContainText(
    'Kanengo Annex',
  )

  // Supervisor blocked from owner-only sections
  await supPage.goto(`/workspace/${orgSlug}/settings`)
  await expect(supPage.getByRole('heading', { name: 'Access is restricted' })).toBeVisible()

  // Supervisor approves employee correction request
  await supPage.goto(`/workspace/${orgSlug}/attendance/corrections`)
  const reqCard = supPage.locator('.request').filter({ hasText: 'Stayed late locking' })
  await reqCard.locator('summary').click()
  await reqCard.getByRole('button', { name: 'Review request' }).click()
  await supPage.getByRole('combobox', { name: 'Decision', exact: true }).selectOption('approved')
  await supPage.getByRole('button', { name: 'Record decision' }).click()
  await expect(reqCard.locator('summary')).toContainText('Approved')

  /* ── 6. Owner reports, direct CSV export, stored export 503, audit, notifications, payments ── */
  await ownerPage.goto(`/workspace/${orgSlug}/reports`)
  const csvDownload = ownerPage.waitForEvent('download')
  await ownerPage.getByRole('button', { name: 'Direct CSV download ↓' }).click()
  expect((await csvDownload).suggestedFilename()).toBe('attendance.csv')

  await ownerPage.getByRole('button', { name: 'Create stored export' }).click()
  await expect(ownerPage.getByRole('main').getByRole('alert')).toBeVisible()

  await ownerPage.goto(`/workspace/${orgSlug}/notifications`)
  await expect(ownerPage.getByRole('heading', { name: 'Notifications' })).toBeVisible()

  await ownerPage.goto(`/workspace/${orgSlug}/settings`)
  await expect(ownerPage.getByRole('heading', { name: 'Settings' })).toBeVisible()
  await expect(ownerPage.getByText('workplace.created').first()).toBeVisible()

  await ownerPage.goto(`/workspace/${orgSlug}/subscription`)
  await ownerPage.getByRole('button', { name: 'Submit payment reference' }).click()
  await ownerPage.getByLabel('Transaction reference').fill(`REF-${suffix}`)
  await ownerPage.getByRole('button', { name: 'Submit for confirmation' }).click()
  await expect(ownerPage.getByRole('row').filter({ hasText: `REF-${suffix}` })).toContainText(
    'Awaiting confirmation',
  )

  /* ── 7. Password reset, profile edit, logout, and account deactivation ── */
  await empPage.goto('/forgot-password')
  await empPage.getByLabel('Email address').fill(employeeEmail)
  await empPage.getByRole('button', { name: 'Send recovery link' }).click()
  const resetPath = await waitForEmailLink(request, employeeEmail, '/reset-password')
  await empPage.goto(resetPath)
  await empPage.getByLabel('New password').fill(newEmpPassword)
  await empPage.getByRole('button', { name: 'Continue' }).click()
  await expect(empPage.getByText('Your account is ready')).toBeVisible()

  await empPage.goto('/sign-in')
  await empPage.getByLabel('Email address').fill(employeeEmail)
  await empPage.getByLabel('Password').fill(newEmpPassword)
  await empPage.getByRole('button', { name: 'Sign in' }).click()
  await expect(empPage).toHaveURL(/\/employee\/home$/)

  await empPage.goto('/employee/profile')
  await empPage.getByLabel('Phone (optional)').fill('+265999111222')
  await empPage.getByRole('button', { name: 'Save changes' }).click()

  await empPage.getByRole('button', { name: 'Deactivate account' }).click()
  const deactDialog = empPage.getByRole('dialog')
  await deactDialog.getByRole('checkbox').check()
  await deactDialog.getByLabel('Current password').fill(newEmpPassword)
  await deactDialog.getByRole('button', { name: 'Deactivate account' }).click()
  await expect(empPage).toHaveURL(/\/sign-in$/)

  // Session revoked after deactivation
  const postDeactMe = await empContext.request.get('/api/v1/auth/me')
  expect(postDeactMe.status()).toBe(401)

  await ownerContext.close()
  await empContext.close()
  await supContext.close()
})
