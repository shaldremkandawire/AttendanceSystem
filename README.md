# WorkSure

An attendance-first web application for Malawian workplaces. This project continues the **WorkSure UI/UX design** v0 export. The original brief allows a typed frontend integration when a backend is unavailable; that is the implementation in this repository.

## Run locally

Use Node 20.19+ and the pinned pnpm version:

```sh
corepack pnpm install --frozen-lockfile
corepack pnpm dev
```

Open **http://localhost:3000** for the public site, or **http://localhost:3000/preview** for the four sample roles. The owner has a populated organisation and a new one: switch to **Mzati Pharmacy → Resume setup** to try onboarding. The employee starts with an available shift. For a successful desktop preview check-in, use the browser’s location simulator at the Area 3 Shop coordinates (`-13.98312, 33.77418`) and sample PIN `48213`, or scan the owner’s workplace poster. Changing the location exercises distance rejection. These credentials belong exclusively to the fictional development fixture.

## Workplace tour

The landing page includes a self-hosted, 63-second workplace tour with English captions and a transcript. The film pairs illustrative workplace footage with screens captured from the WorkSure sample workspace. Presenter and shop-floor footage: [Anthony Shkraba Production](https://www.pexels.com/video/a-man-walking-and-talking-in-the-camera-while-holding-a-notebook-and-a-pen-8135871/) and Tiger Lily ([entrance](https://www.pexels.com/video/men-talking-while-walking-in-the-warehouse-4280746/), [aisle](https://www.pexels.com/video/man-doing-inventory-at-the-warehouse-in-his-digital-tablet-4292582/), [supervisor](https://www.pexels.com/video/men-having-a-conversation-at-work-in-the-warehouse-4293549/), [closing](https://www.pexels.com/video/men-in-the-warehouse-having-a-discussion-4280924/)), under the [Pexels license](https://www.pexels.com/license/). The original script uses [Piper Joe](https://huggingface.co/rhasspy/piper-voices/blob/main/en/en_US/joe/medium/MODEL_CARD) voice-over. The people shown are actors, not WorkSure customers.

## Choose the data source

| Configuration at build time | Behaviour |
|---|---|
| Development, no API URL | Labelled, role-switchable sample application. Sample changes survive reloads in the same tab on the same day. No messages or money are sent. |
| `NEXT_PUBLIC_WORKSURE_API_URL=https://…` | All reads and writes use the configured HTTP service. No fixture fallback on error. |
| Production, no API URL | Public site and published prices work; account and workspace operations explain that the service is not connected. The preview route is unavailable. |
| `NEXT_PUBLIC_WORKSURE_DEMO=true` | Explicit demonstration build if no API URL is set. Never use for a live customer deployment. |

Optional: `NEXT_PUBLIC_SUPPORT_EMAIL`, `NEXT_PUBLIC_SUPPORT_PHONE`, `NEXT_PUBLIC_MAP_STYLE_URL`. Set a commercially licensed MapLibre style URL for production maps. Without it, workplace coordinates and radius remain available. Camera, location and service worker require HTTPS or localhost.

## Deliverables

| Brief item | Implementation |
|---|---|
| 1. Public research | [Research and design decisions](docs/design.md) |
| 2. Design system | Local variable Inter, original mark, paper/ink tokens, semantic states, typography and responsive rules in `app/globals.css`, `app/worksure.css`, `app/fonts/` |
| 3–4. Role architecture and shells | `lib/navigation.ts`, `components/shell.tsx`; tenant switcher, collapsible navigation, mobile drawer, employee bottom navigation |
| 5–6. Owner and supervisor | `/workspace/[slug]/dashboard`, workforce directories, profiles, workplace posters and maps, schedules, records, timesheets, reviews, notifications, settings and help; supervisors have workplace-scoped data and actions |
| 7. Employee PWA | `/employee/home`, `/employee/clock`, `/employee/history`, `/employee/schedule`, `/employee/profile`; manifest, icons, public-only offline fallback |
| 8. Platform operator | `/platform/dashboard`, `/platform/organisations`, `/platform/subscriptions`, `/platform/support`, `/platform/settings` |
| 9. Accounts and setup | `/sign-in`, `/register`, `/forgot-password`, `/reset-password?token=…`, `/activate?token=…`, `/invitation?token=…`, and `/workspace/[slug]/onboarding` |
| 10. Attendance verification | Camera scan, numeric PIN, one-shot geolocation, response/error handling, offline review drafts, correction history |
| 11. Reports and subscriptions | Period, employee and workplace summaries, filtered CSVs, configurable MK pricing, manual payment submission and operator confirmation |
| 12. Marketing | `/` and `/pricing`: product figure, verification, audience, process, packages, FAQ and support |
| 13. Reusable components | `components/work-ui.tsx`, `components/ui/`, `components/workforce-forms.tsx`, `components/attendance-data.tsx`, `components/corrections.tsx` |
| 14. Backend integration | [Integration contract and outstanding services](docs/api-contract.md), `lib/domain/types.ts`, `lib/api/contract.ts`, `lib/api/http.ts` |
| 15. Testing and handoff | [QA guide](docs/testing.md), `tests/workflows.spec.ts`, Playwright, lint, typecheck and production build |

No authentication server, database, email sender, payment processor or production tenant is provisioned by this frontend.
# AttendanceSystem
