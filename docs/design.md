# Design research and implementation decisions

## Public research

- [Connecteam: Employee Time Clock](https://connecteam.com/employee-time-clock-app/) groups time recording, the manager’s live view and timesheet review as successive jobs. Its public navigation groups operational features separately from communications and HR. WorkSure applies that distinction to **Workforce**, **Time & attendance** and **Insights**. A supervisor sees the work site, while an employee opens directly on their shift.
- [Connecteam: Employee Onboarding](https://connecteam.com/solutions/employee-onboarding/) describes bringing employees into a mobile workplace. WorkSure’s smaller setup sequence ends at a concrete outcome: an assigned employee and a printable code at the door. Operators can leave setup between steps.
- [Attio’s public product presentation](https://attio.com/) puts identity, record details and a chronological activity history together. WorkSure pairs a correction with its original times and dated review trail; employee records link to a profile rather than expanding every field in the directory.

These are observations of public pages, not authenticated product audits. The attempted Attio table-view documentation URL was unavailable; no conclusions about its private filtering controls are claimed. No competitor screenshot, logo, illustration, code, customer data or marketing claim is included in WorkSure.

## Original design language

The interface is organised like a day register: an organisation and date at the top, compact totals, then the people or exceptions behind them. The marketing illustration is an original HTML/CSS clock interface with a symbolic QR icon, not an image of a real employee or a working credential. Reports aggregate available employee-days. Small teams get a compact table instead of a large chart.

- Warm paper `#F5F3ED`, white records, charcoal ink `#20211F`, primary forest `#0F6B47`. Status always includes text; shape and icon supplement colour.
- Inter variable Latin is self-hosted through `next/font/local`; OFL licence is alongside the font. Georgia italic appears only in the marketing headline. Operational numerals use tabular alignment.
- Expanded navigation is 240px. Smaller screens use a focus-managed shadcn/Base UI dialog; tables scroll inside their own container. Employee navigation and primary actions use touch-sized targets. Reduced-motion rules apply globally.
- Keyboard-operable native controls, explicit labels, error/status announcements, modal titles, visible focus, and a printable poster are part of the UI, not alternate mock-ups.
- Related inputs share visible legends and semantic fieldsets: employee identity/contact and assignment/access; workplace details and attendance boundary; working days, shift hours and time rules; correction target, proposed times and evidence; verification rules and notification delivery. Date controls for dashboard trends sit with the trend, so changing the analysis period does not change today’s register. The same groups stack in reading order on small screens.

## Roles and journeys

| Role | Entry and workflow | Information boundary |
|---|---|---|
| Owner | Select organisation → setup, overview, directory, workplaces, schedules → review exceptions, export or submit payment | Membership in the URL’s organisation; owner-only credential and billing controls |
| Supervisor | Assigned workplace dashboard → employee/shift → correction review | Assigned employees, attendance and allowed workplace notifications; no owner or billing controls |
| Employee | Today’s shift → QR/PIN → location → submitted → result or correction | Own work context and history; never receives the workplace credential list |
| Platform | Organisation register → subscription/payment review or time-limited support request | Account-level data; no general-purpose navigation into tenant employee records |

Next.js layouts retain the relevant application shell on deep links. Membership checks precede mounting protected content. SWR keys include workspace and date range where applicable. The fixture enforces the corresponding access rules for preview; the real API must enforce them independently.
