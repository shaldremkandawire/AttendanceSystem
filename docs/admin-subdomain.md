# Dedicated Super Admin subdomain

`admin.nthawi.tech` runs as a **separate frontend process** with its own audience. Do not serve it from the ordinary application or rely on a hostname header, hidden link or client-side check as the only control.

## Frontend process

Build the same standalone artifact as the ordinary frontend, then start a second process with:

```sh
NTHAWI_APP_AREA=admin
NTHAWI_ADMIN_ORIGIN=https://admin.nthawi.tech
NTHAWI_API_ORIGIN=http://api:3001
PORT=3000
HOSTNAME=0.0.0.0
```

`NTHAWI_APP_AREA=admin`:

- redirects `/` and `/sign-in` to `/admin/sign-in`;
- returns 404 for every non-admin path except `/platform/*`;
- removes ordinary registration, recovery and employee routes;
- renders the mandatory authenticator field and calls `/api/v1/platform/auth/*` only;
- rejects any session whose `platformAdmin` flag is not `true`.

The ordinary process leaves the admin flag unset. It returns 404 for `/admin/*` and `/platform/*` in production, has no authenticator field, and proxies only ordinary API routes. The same-origin proxy forwards a verified `Origin` to the backend and does not accept a caller-supplied admin origin.

## Backend process

The backend requires a distinct `ADMIN_ORIGIN` with `https` in production:

```sh
APP_ORIGIN=https://nthawi.tech
ADMIN_ORIGIN=https://admin.nthawi.tech
```

It sets an HttpOnly `ws_admin_session` cookie scoped to `/api/v1/platform` and requires a password plus an unused six-digit TOTP for login. Ordinary login can never grant `platformAdmin`, and pre-cutover privileged cookies were revoked by the Phase 36 attendance-security migration.

## Reverse proxy

Route both hostnames to the respective frontend process. Proxy `/api/v1` on each hostname to the same backend service; preserve `Origin`, `Cookie` and `Set-Cookie`, and do not cache API responses.

```text
https://nthawi.tech/*            -> ordinary frontend
https://nthawi.tech/api/v1/*     -> ordinary frontend proxy -> backend
https://admin.nthawi.tech/*      -> admin frontend
https://admin.nthawi.tech/api/v1/* -> admin frontend proxy -> backend
```

Terminate TLS at the reverse proxy; set `X-Forwarded-Proto` and `X-Forwarded-For` only from that trusted proxy address. Do not add DNS changes in the frontend repository. Configure DNS with the organisation's infrastructure owner.

## Verification

Start the admin process against a backend with `ADMIN_ORIGIN` set to the admin origin and run:

```sh
pnpm test:admin
```

The test verifies mandatory TOTP, an isolated HttpOnly admin cookie, session restoration, sign-out and rejection of ordinary routes and untrusted origins from the admin process.
