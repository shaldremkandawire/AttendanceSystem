# Frontend production and coordinated release notes

## Map configuration

`NEXT_PUBLIC_MAP_STYLE_URL` is a public MapLibre style URL. Supply it as a build-time environment variable when building the frontend image or deployment artifact. Configure it with a provider whose terms cover the intended commercial use, traffic volume, attribution and geography. It is embedded in browser assets; never put a secret API key in a `NEXT_PUBLIC_*` variable.

`NEXT_PUBLIC_SATELLITE_STYLE_URL` is optional and also build-time. It is offered only when a street style and a satellite style are both configured, and satellite imagery is requested only after an administrator selects it. Review the imagery provider's licence, attribution, quota and Malawi coverage before enabling it. No imagery service is activated or purchased by this repository.

OpenFreeMap documents commercial use of its public styles and shows the required attribution, but its public service is provided as-is without an availability guarantee and may be discontinued. MapLibre displays style/source attribution when supplied by the style. OpenStreetMap data is licensed under ODbL and requires attribution; the map link and coordinate fallback remain available without a configured style. Malawi coverage and imagery detail depend on the underlying local data and provider. Validate representative urban and rural workplaces in Malawi before selecting a production provider.

When no style is configured or the style cannot load, the form still supports manual latitude/longitude entry and OpenStreetMap share links. It renders a local coordinate preview of the saved boundary, proposed boundary and device-reported uncertainty. The map library is loaded only when a user opens a map; an unconfigured production site makes no tile requests. See [map configuration](../lib/config/map.ts).

Provider references: [OpenFreeMap terms](https://openfreemap.org/tos/), [OpenFreeMap quick start and attribution](https://openfreemap.org/quick_start/), and [OpenStreetMap copyright and attribution](https://www.openstreetmap.org/copyright).

## PWA cache and application updates

The service worker caches only the offline page and public Nthawi icons. It bypasses `/api/v1/`, does not cache navigations, and does not persist private employee data or attendance responses. API requests also use `no-store`. Offline correction drafts remain in origin-scoped `localStorage`; they contain the draft date/time/action and never location coordinates or clock credentials. A service-worker upgrade does not clear those drafts.

When a new service worker finishes installing on a controlled page, Nthawi displays a refresh notice. The user chooses **Refresh Nthawi**; the waiting worker activates and the page reloads to load current rules and assets. The worker script is served with `no-cache, no-store, must-revalidate`, and registration disables HTTP cache use for worker updates. If a browser keeps an old tab open through a backend release, its stale request is subject to backend validation; incompatible workplace confirmation writes receive an API error and the stored workplace coordinates remain authoritative. Ask users to refresh before resuming an open workplace form.

For coordinated releases, publish the backend contract and frontend assets in a planned window, then verify the deployed frontend against that backend. Keep the backend's strict request validation enabled. If a stale client receives a validation response, have the administrator refresh, review the saved pin, and explicitly confirm the intended location again. Never reinterpret a rejected stale payload as a valid confirmation.

## Docker and deployment settings

Build from the frontend repository root with the tracked, conventional [Dockerfile](../Dockerfile). The root [.dockerignore](../.dockerignore) excludes `.env*`, dependency folders, build outputs and local certificates from the build context. The image is a Next.js standalone build and runs as the unprivileged `node` user.

`NEXT_PUBLIC_MAP_STYLE_URL`, `NEXT_PUBLIC_SATELLITE_STYLE_URL`, `NEXT_PUBLIC_SUPPORT_EMAIL` and `NEXT_PUBLIC_SUPPORT_PHONE` are build-time values; changing them requires rebuilding the frontend image. `NTHAWI_API_ORIGIN` is server-only and is read at runtime by the API proxy. For private container networking, set it to `http://api:3001`; the browser continues to call the same-origin `/api/v1` path. Do not expose backend credentials or the API origin as public browser variables.

The GitHub Actions container workflow builds the root Dockerfile for validation only. It does not log in to a registry, publish an image or deploy it. Supply public map style values through repository variables if CI should build the configured-map variant; blank values exercise the no-provider fallback.

## Dedicated administrator hostname

Run a second instance of the same frontend image for `admin.nthawi.tech`. Set its runtime `NTHAWI_APP_AREA=admin`, `NTHAWI_ADMIN_ORIGIN=https://admin.nthawi.tech`, and server-only `NTHAWI_API_ORIGIN=http://api:3001`. Keep the ordinary instance on the main application hostname without the admin area setting. The reverse proxy should route the admin hostname to that separate frontend instance; the API should use backend `ADMIN_ORIGIN=https://admin.nthawi.tech` and retain the ordinary frontend separately as `APP_ORIGIN`. These frontend and backend values must match the HTTPS origins exactly.

The main instance blocks `/admin/*` and `/platform/*`; the admin instance exposes the dedicated sign-in and platform routes and restricts its API proxy to platform operations. The API validates `ADMIN_ORIGIN`, administrator role and the separate `ws_admin_session` cookie, so hostname routing and hidden links are additional separation rather than the security boundary. Use the same reviewed image digest for both instances and keep map/build-time values aligned. No DNS or production routing change is performed by this repository work.

In local development, the main app is the default. To exercise the admin app, run a separate server with `NTHAWI_APP_AREA=admin`, `NTHAWI_ADMIN_ORIGIN` set to that local HTTPS/localhost origin, and point it at the same API proxy. Set backend `ADMIN_ORIGIN` to the matching origin for live administrator authentication.

## Dedicated Super Admin origin

The administrative application runs in a separate frontend process selected with `NTHAWI_APP_AREA=admin`. See [admin subdomain setup](./admin-subdomain.md) for the environment, backend `ADMIN_ORIGIN`, reverse-proxy routing and verification steps. Do not rely on frontend hostname checks alone; the backend enforces a separate admin cookie, MFA, origin and route scope.

## Content Security Policy

The frontend currently does not send a Content-Security-Policy header. Keep the existing security headers, including camera and geolocation permissions, unchanged while preparing CSP. Start with `Content-Security-Policy-Report-Only` and collect violations on representative owner and employee flows. A policy must account for the deployed identity/auth origins, MapLibre style/tile/glyph/sprite hosts, its worker (`worker-src 'self' blob:` where needed), QR image data URLs, camera media streams, and any analytics source actually enabled. Use a nonce-based policy only with the current Next.js nonce guidance and avoid making otherwise static routes dynamic unintentionally. Enforce the policy after map, authentication, QR scanning and account flows pass in production; do not use broad wildcards to silence reports.
