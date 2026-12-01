import { expect, test } from '@playwright/test'

function json(status: number, body: unknown) {
  return {
    status,
    contentType: 'application/json',
    headers: { 'cache-control': 'no-store' },
    body: JSON.stringify(body),
  }
}

test('session provider distinguishes confirmed 401 from 503 service unavailable', async ({
  page,
}) => {
  let failWith503 = true
  await page.route('**/api/v1/auth/me', async (route) => {
    if (failWith503) {
      await route.fulfill(
        json(503, {
          success: false,
          error: { code: 'UNAVAILABLE', message: 'The service is temporarily unavailable.' },
          message: 'The service is temporarily unavailable.',
        }),
      )
    } else {
      await route.fulfill(
        json(401, {
          success: false,
          error: { code: 'UNAUTHENTICATED', message: 'Sign in to continue.' },
          message: 'Sign in to continue.',
        }),
      )
    }
  })

  await page.goto('/employee/home')
  await expect(page.getByRole('heading', { name: 'The service is temporarily unavailable' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
  await expect(page.getByText('Sign in to continue')).not.toBeVisible()

  failWith503 = false
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('heading', { name: 'Sign in to continue' })).toBeVisible()
})

test('platform admin TOTP sign-in, payment review, health, and unavailable support desk', async ({
  page,
}) => {
  let loginPayload: Record<string, unknown> | null = null
  let authenticated = false
  let paymentStatus: 'awaiting_confirmation' | 'confirmed' = 'awaiting_confirmation'

  await page.route('**/api/v1/**', async (route) => {
    const req = route.request()
    const path = new URL(req.url()).pathname.replace('/api/v1', '')

    if (path === '/auth/me') {
      if (!authenticated) {
        return route.fulfill(
          json(401, {
            success: false,
            error: { code: 'UNAUTHENTICATED', message: 'Sign in to continue.' },
            message: 'Sign in to continue.',
          }),
        )
      }
      return route.fulfill(
        json(200, {
          user: { id: 'adm-1', fullName: 'Platform Ops', email: 'ops@nthawi.test', phone: null },
          platformAdmin: true,
          memberships: [],
        }),
      )
    }

    if (path === '/auth/login' && req.method() === 'POST') {
      loginPayload = req.postDataJSON() as Record<string, unknown>
      expect(req.headers()['x-nthawi-request']).toBe('1')
      authenticated = true
      return route.fulfill(
        json(200, {
          user: { id: 'adm-1', fullName: 'Platform Ops', email: 'ops@nthawi.test', phone: null },
          platformAdmin: true,
          memberships: [],
        }),
      )
    }

    if (path === '/plans') {
      return route.fulfill(
        json(200, [
          { id: 'starter', name: 'Starter', minEmployees: 4, maxEmployees: 10, monthlyPrice: 12500 },
        ]),
      )
    }

    if (path === '/platform/organisations') {
      return route.fulfill(
        json(200, [
          {
            id: 'org-1',
            name: 'Chitsime Hardware',
            slug: 'chitsime-hardware',
            contactEmail: 'owner@chitsime.test',
            registeredAt: '2026-11-01T08:00:00Z',
            trialEndsAt: '2026-12-01T23:59:59Z',
            planId: 'starter',
            status: 'trial',
            employeeCount: 6,
          },
        ]),
      )
    }

    if (path === '/platform/payments') {
      return route.fulfill(
        json(200, [
          {
            id: 'pay-1',
            organisationId: 'org-1',
            organisationName: 'Chitsime Hardware',
            planId: 'starter',
            amount: 12500,
            method: 'bank_transfer',
            reference: 'NBM-LIVE-1001',
            status: paymentStatus,
            submittedAt: '2026-11-28T09:00:00Z',
            reviewedAt: paymentStatus === 'confirmed' ? '2026-12-01T10:00:00Z' : null,
          },
        ]),
      )
    }

    if (path === '/platform/payments/pay-1/review' && req.method() === 'POST') {
      expect(req.postDataJSON()).toEqual({ decision: 'confirmed' })
      paymentStatus = 'confirmed'
      return route.fulfill(
        json(201, {
          id: 'pay-1',
          organisationId: 'org-1',
          organisationName: 'Chitsime Hardware',
          planId: 'starter',
          amount: 12500,
          method: 'bank_transfer',
          reference: 'NBM-LIVE-1001',
          status: 'confirmed',
          submittedAt: '2026-11-28T09:00:00Z',
          reviewedAt: '2026-12-01T10:00:00Z',
        }),
      )
    }

    if (path === '/platform/health') {
      return route.fulfill(
        json(200, {
          checkedAt: '2026-12-01T10:00:00Z',
          services: [
            { id: 'api', name: 'Application API', state: 'operational' },
            { id: 'db', name: 'Attendance database', state: 'operational' },
          ],
        }),
      )
    }

    return route.fulfill(
      json(404, {
        success: false,
        error: { code: 'NOT_FOUND', message: 'Not found' },
        message: 'Not found',
      }),
    )
  })

  await page.goto('/sign-in')
  await page.getByLabel('Email address').fill('ops@nthawi.test')
  await page.getByLabel('Password').fill('very-secure-passphrase')
  await page.getByLabel(/Authenticator code/).fill('654321')
  await page.getByRole('button', { name: 'Sign in' }).click()

  await expect(page).toHaveURL(/\/platform\/dashboard$/)
  expect(loginPayload).toEqual({
    email: 'ops@nthawi.test',
    password: 'very-secure-passphrase',
    otp: '654321',
  })
  await expect(page.getByText('MK12,500')).not.toBeVisible()
  await expect(page.getByText('Application API')).toBeVisible()
  await expect(page.getByText('Open tickets')).not.toBeVisible()

  await page.goto('/platform/subscriptions')
  await expect(page.getByText('MK12,500')).toBeVisible()
  await page.getByRole('button', { name: 'Confirm payment' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Confirm payment' }).click()
  await expect(page.getByRole('row').filter({ hasText: 'NBM-LIVE-1001' })).toContainText(
    'Confirmed',
  )

  await page.goto('/platform/support')
  await expect(
    page.getByText('Support tickets and time-limited support access grants are not available'),
  ).toBeVisible()
})

test('attendance receipt recovery after timeout, REVIEW_REQUIRED UI, and stored export flow', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['geolocation'])
  await context.setGeolocation({ latitude: -13.98, longitude: 33.77, accuracy: 20 })

  let seenRequestId = ''
  let attemptsCalls = 0

  await page.route('**/api/v1/**', async (route) => {
    const req = route.request()
    const path = new URL(req.url()).pathname.replace('/api/v1', '')

    if (path === '/auth/me') {
      return route.fulfill(
        json(200, {
          user: { id: 'usr-1', fullName: 'Thandi Phiri', email: 'thandi@test.mw', phone: null },
          platformAdmin: false,
          memberships: [
            {
              organisationId: 'org-1',
              organisationSlug: 'chitsime',
              organisationName: 'Chitsime',
              role: 'owner',
              employeeId: 'emp-1',
              workplaceIds: ['wp-1'],
            },
          ],
        }),
      )
    }

    if (path === '/organisations/chitsime/attendance/me/today') {
      return route.fulfill(
        json(200, {
          organisation: {
            id: 'org-1',
            slug: 'chitsime',
            name: 'Chitsime',
            timezone: 'Africa/Blantyre',
            pinLength: 5,
            allowPinEntry: true,
          },
          employee: {
            id: 'emp-1',
            organisationId: 'org-1',
            membershipId: 'mem-1',
            employeeCode: 'E-1',
            fullName: 'Thandi Phiri',
            email: 'thandi@test.mw',
            phone: null,
            position: 'Clerk',
            role: 'employee',
            employmentStartDate: '2026-11-01',
            employmentEndDate: null,
            status: 'active',
            createdAt: '2026-11-01T08:00:00Z',
            updatedAt: '2026-11-01T08:00:00Z',
            workplaceId: 'wp-1',
            scheduleId: 'sch-1',
            supervisedWorkplaceIds: [],
          },
          workplace: {
            id: 'wp-1',
            organisationId: 'org-1',
            name: 'Area 3 Shop',
            address: 'Area 3',
            latitude: -13.98,
            longitude: 33.77,
            radiusMeters: 100,
            maxAccuracyMetres: 50,
            timezone: 'Africa/Blantyre',
            policyVersion: 1,
            status: 'active',
            createdAt: '2026-11-01T08:00:00Z',
            updatedAt: '2026-11-01T08:00:00Z',
            geofenceEnabled: true,
            credentials: null,
          },
          schedule: {
            id: 'sch-1',
            organisationId: 'org-1',
            name: 'Day',
            days: [0, 1, 2, 3, 4, 5, 6],
            startTime: '08:00',
            endTime: '17:00',
            graceMinutes: 10,
            breakMinutes: 60,
            flexible: false,
            version: 1,
            status: 'ACTIVE',
            createdAt: '2026-11-01T08:00:00Z',
          },
        }),
      )
    }

    if (path === '/organisations/chitsime/attendance/me/history') {
      return route.fulfill(json(200, []))
    }

    if (path === '/organisations/chitsime/corrections/me') {
      return route.fulfill(json(200, []))
    }

    if (path === '/organisations/chitsime/attendance/attempts' && req.method() === 'POST') {
      attemptsCalls += 1
      const body = req.postDataJSON() as { clientRequestId: string }
      seenRequestId = body.clientRequestId
      return route.abort('failed')
    }

    if (path.startsWith('/organisations/chitsime/attendance/attempts/by-request/')) {
      const requestedId = path.split('/').pop()
      expect(requestedId).toBe(seenRequestId)
      return route.fulfill(
        json(200, {
          success: false,
          attemptId: 'att-99',
          verificationStatus: 'REVIEW_REQUIRED',
          error: {
            code: 'stale_location',
            canRetry: true,
            canRequestCorrection: true,
          },
        }),
      )
    }

    if (path === '/organisations/chitsime/dashboard/summary') {
      return route.fulfill(
        json(200, {
          expected: 0,
          checkedIn: 0,
          onTime: 0,
          late: 0,
          absent: 0,
          overdue: 0,
          notYet: 0,
          working: 0,
          incomplete: 0,
          checkedOut: 0,
          grossDurationSeconds: 0,
          attendancePercent: null,
          punctualityPercent: null,
        }),
      )
    }

    if (path.startsWith('/organisations/chitsime/reports/')) {
      return route.fulfill(json(200, []))
    }

    if (path === '/organisations/chitsime/employees') {
      return route.fulfill(json(200, []))
    }

    if (path === '/organisations/chitsime/workplaces') {
      return route.fulfill(json(200, []))
    }

    if (path === '/organisations/chitsime/notifications') {
      return route.fulfill(json(200, []))
    }

    if (path === '/organisations/chitsime/organisation' || path === '/organisations/chitsime') {
      return route.fulfill(
        json(200, {
          id: 'org-1',
          name: 'Chitsime',
          slug: 'chitsime',
          businessType: null,
          contactEmail: 'owner@test.mw',
          contactPhone: null,
          timezone: 'Africa/Blantyre',
          currency: 'MWK',
          logoKey: null,
          status: 'ACTIVE',
          onboardingCompletedAt: '2026-11-01T08:00:00Z',
          createdAt: '2026-11-01T08:00:00Z',
          updatedAt: '2026-11-01T08:00:00Z',
          country: 'Malawi',
          onboardingStep: 'done',
          settings: {
            pinLength: 5,
            allowPinEntry: true,
            minGpsAccuracyMeters: 50,
            notifyLateArrivals: true,
            notifyMissedCheckouts: true,
            notifyCorrectionRequests: true,
            dailySummaryEmail: false,
          },
          industry: null,
        }),
      )
    }

    if (path === '/organisations/chitsime/exports' && req.method() === 'POST') {
      return route.fulfill(json(201, { id: 'exp-123' }))
    }

    if (path === '/organisations/chitsime/exports/exp-123') {
      return route.fulfill(json(200, { url: 'https://storage.example.test/exp-123.csv' }))
    }

    return route.fulfill(json(200, []))
  })

  await page.goto('/employee/clock')
  await page.getByRole('button', { name: 'Enter PIN' }).click()
  await page.getByLabel('Workplace PIN').fill('12345')
  await page.getByRole('button', { name: 'Check in with PIN' }).click()

  await expect(page.getByRole('main').getByRole('alert')).toContainText('Review required')
  expect(attemptsCalls).toBe(1)
  await expect(page.getByRole('link', { name: 'Request a correction →' })).toBeVisible()

  await page.goto('/workspace/chitsime/reports')
  await expect(page.getByText('Unavailable').first()).toBeVisible()
  await page.getByRole('button', { name: 'Create stored export' }).click()
  await expect(page.getByText('exp-123')).toBeVisible()
  await page.getByRole('button', { name: 'Get 60s download link' }).click()
  await expect(
    page.getByRole('link', { name: /Download stored CSV \(expires in 60 seconds\)/ }),
  ).toHaveAttribute('href', 'https://storage.example.test/exp-123.csv')
})
