# Running and verifying WorkSure

```sh
corepack pnpm lint
corepack pnpm typecheck
corepack pnpm exec playwright install chromium
corepack pnpm test
corepack pnpm build
corepack pnpm start
```

The test runner starts its own preview server on `127.0.0.1:3187`. Leave that port free. If this project already has a development server running, set `WORKSURE_TEST_BASE_URL=http://localhost:3000` to test that **sample-data preview** instead. To use an installed browser, set `PLAYWRIGHT_CHANNEL=msedge` or `chrome` before running tests. On Windows PowerShell, use `$env:PLAYWRIGHT_CHANNEL = 'msedge'`. Test contexts have independent storage. Navigation, out-of-bound location tests, generated records and payment decisions occur only in the fixture.

## Coverage

`tests/workflows.spec.ts` exercises the role picker, navigation and direct-route restrictions, organisation switching, resumable setup, employee invitation and profile, CSV download, GPS rejection and PIN check-in/out, offline draft → review → approval, manual payment confirmation, shift/grace boundaries and spreadsheet escaping. Responsive checks cover 360, 390, 768, 1024 and 1440 CSS pixels and distinguish scrollable tables from page overflow.

The QR test takes the actual PNG rendered on the owner's workplace poster, streams it as a camera frame in the employee browser and checks the resulting confirmed preview check-in. Physical camera permission prompts and hardware performance still need device testing.

Navigation checks expand related sidebar sections and exercise record search in the top navigation. The command-palette test uses both ⌘K and Ctrl+K, checks keyboard focus and role restrictions, and opens a correction form without submitting it. The landing-page media check plays the actual film in a mobile-sized browser, loads its timed captions and opens the transcript.

## Hardware and real-service acceptance

| Check | Expected |
|---|---|
| Owner → Workplaces → detail | Radius and coordinates visible; map loads on request when licensed style is configured. Download a QR and print a poster without surrounding navigation. Regenerating it invalidates the old code. |
| Employee on an HTTPS phone | Camera permission, framing, QR decoding and torch when supported. Denial offers PIN. Both methods request location. Poor accuracy, wrong site, expired session and duplicate actions should not appear as successful shifts. |
| Employee loses connectivity | An already open clock records only a pending device-time draft. Reconnect, submit for review, inspect the original times and audit trail as owner. An offline navigation after PWA installation opens a non-confidential fallback. |
| Session and billing | Sign out, navigate back, try another tenant URL. Real API must reject unauthorised reads and writes, including direct requests. Check transaction references externally before operator confirmation. |
| Accessibility | Tab through filters, dialog controls and bottom navigation; close dialogs with Escape, check focus return and validation announcements. Test zoom and a screen reader on target hardware. |

Browser automation does not certify WCAG compliance, physical GPS accuracy, real email delivery, money settlement, or low-end Android camera performance. Those need target devices and a connected service before a live pilot.
