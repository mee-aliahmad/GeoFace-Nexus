# GeoFace Nexus

A workforce attendance and site-monitoring system for organizations that post staff to remote sites — security posts, construction sites, client locations, and field duties. Attendance is marked only after a three-step check: the employee is inside the site's geofence, passes a liveness check, and matches their enrolled face.

The codebase holds **two UIs in one app**:

- **Employee mobile app** — a phone-width UI (`max-w-[430px]`) for checking in, responding to session alerts, requesting leave, and filing incident reports.
- **Admin dashboard** — a desktop UI (fixed sidebar + header) for managing employees, sites, geofences, shifts, attendance, alerts, leave, and incidents.

> **This is a frontend-only prototype.** There is no backend, no database, and no network layer. All data comes from mock arrays in [src/data/](src/data/) and lives in `localStorage`. Login, geofencing, liveness, and face recognition are all **simulated** — no camera or GPS is ever accessed. See [Known limitations](#known-limitations--next-steps).

---

## Quick start

```bash
npm i
npm run dev
```

Then open the URL Vite prints (default `http://localhost:5173`) and log in with the demo credentials below.

| Script | What it does |
|---|---|
| `npm run dev` | Vite dev server with HMR |
| `npm run build` | Production build to `dist/` |
| `npm run typecheck` | `tsc --noEmit` across `src/` — currently clean |

## Demo credentials

Defined in `MOCK_CREDENTIALS` in [src/constants/index.ts](src/constants/index.ts) and checked client-side in [src/store/authStore.ts](src/store/authStore.ts).

| Role | Where | Credentials |
|---|---|---|
| Employee | `/login` | ID `EMP001` · password `employee123` |
| Admin | `/admin/login` | Email `admin@geofacenexus.com` · password `admin123` |

The employee form asks for an **employee ID**; the admin form asks for an **email**. Signing in as an employee lands on `/dashboard`; as an admin, `/admin/dashboard`.

To sign out of a stuck session, clear the `geoface-*` keys from `localStorage`.

---

## Tech stack

| Area | Choice |
|---|---|
| Framework | React 18.3 |
| Build | Vite 6.3 |
| Language | TypeScript 5.8, `strict: true` |
| Routing | React Router 7.13 (`createBrowserRouter`) |
| State | Zustand 5 with the `persist` middleware |
| Forms | react-hook-form 7.55 + Zod 3 via `@hookform/resolvers` |
| Styling | Tailwind CSS 4 (CSS-first config) |
| Charts | Recharts 2.15 |
| Icons | lucide-react |

The runtime dependency list is deliberately small — 10 packages. Anything not in that list was removed (see [Recent cleanup](#recent-cleanup)); please don't reintroduce a library without a live import to justify it.

The `@` path alias maps to `src/` and is configured in both [vite.config.ts](vite.config.ts) and the tsconfigs.

---

## Project structure

```
src/
  main.tsx              Entry — mounts <App> in StrictMode, imports global CSS
  App.tsx               ErrorBoundary wrapping RouterProvider

  routes/
    index.tsx           All 38 routes + catch-all, in one createBrowserRouter call
    ProtectedRoute.tsx  Role gate (employee | admin)

  layouts/
    EmployeeLayout.tsx  Phone-width shell with 5-item bottom nav
    AdminLayout.tsx     Fixed sidebar + top header, global search, notification bell

  pages/
    employee/           17 route components (dashboard, shifts, check-in, leave, ...)
    admin/              20 route components (dashboard, employees, sites, reports, ...)

  features/
    verification/       Self-contained slice: store + types + utils + VerificationFlow

  store/                Zustand stores — one per domain, mostly persisted
  data/                 Mock seed data (~200 lines total)
  types/index.ts        All domain interfaces in one file
  constants/
    enums.ts            13 const-object enums and their derived union types
    index.ts            App config, mock credentials, route name constants
  lib/validations/      6 Zod schemas backing the forms
  components/           Shared components (ErrorBoundary, GlobalSearch, ...)
  styles/               index.css -> fonts.css + tailwind.css + theme.css
  imports/pasted_text/  Original admin dashboard design brief (reference only)
```

Dependencies flow one way, with no cycles:

```
constants/enums  →  types  →  data  →  store  →  pages/layouts
```

Put new domain concepts in that order: enum first, then the interface, then seed data, then the store, then the UI that reads it.

---

## Routing

All routes are declared in [src/routes/index.tsx](src/routes/index.tsx). [ProtectedRoute](src/routes/ProtectedRoute.tsx) guards everything except the splash and the two login pages:

- Not signed in → redirected to `/login` or `/admin/login`, whichever matches the route's required role.
- Signed in with the **wrong** role → bounced to your own dashboard rather than shown a 403.

### Entry

| Path | Page |
|---|---|
| `/` | Splash screen |
| `/login` | Employee login |
| `/admin/login` | Admin login |
| `*` | Catch-all → redirects to `/login` |

### Employee (requires `employee`)

| Path | Page |
|---|---|
| `/permissions` | Camera/location permission priming |
| `/dashboard` | Home — today's shift, quick actions |
| `/shifts` · `/shifts/:id` | Shift list and detail |
| `/check-in` | Check-in entry point |
| `/check-in/verify` | Full-screen verification flow (no bottom nav) |
| `/attendance-history` | Past attendance records |
| `/alerts` · `/alerts/:id` | Session alerts and detail |
| `/leave` | Leave requests + new request form |
| `/incidents` · `/incidents/new` | Incident reports and filing form |
| `/profile` | Employee profile |
| `/notifications` | Notification feed |
| `/help` | Help / FAQ |

### Admin (requires `admin`)

| Path | Page |
|---|---|
| `/admin/dashboard` | Summary cards, attendance chart, recent activity |
| `/admin/employees` | Employee table with filters |
| `/admin/employees/new` · `/admin/employees/edit/:id` | Add / edit employee form |
| `/admin/employees/:id` | Employee detail + activity timeline |
| `/admin/employees/face-enroll` | Face enrollment capture |
| `/admin/sites` · `/admin/sites/:id` | Sites and geofences |
| `/admin/sites/new` | Add site with geofence radius |
| `/admin/shifts` · `/admin/shifts/assign` | Shift management and assignment |
| `/admin/attendance` | Attendance monitoring |
| `/admin/alerts` | Session alerts |
| `/admin/leaves` | Leave approvals |
| `/admin/incidents` | Incident reports |
| `/admin/verification` | Verification monitoring — **not linked in the sidebar** |
| `/admin/reports` | Reports and CSV export |
| `/admin/audit-log` | Audit trail — **not linked in the sidebar** |
| `/admin/notifications` | Admin notification feed |
| `/admin/settings` | Settings |

---

## State management

Ten Zustand stores. Nine persist to `localStorage`; `searchStore` is ephemeral by design.

| Store | Key | Main actions |
|---|---|---|
| [authStore](src/store/authStore.ts) | `geoface-auth` | `login`, `logout` |
| [attendanceStore](src/store/attendanceStore.ts) | `geoface-attendance` | `checkIn`, `checkOut`, `isCheckedIn`, `getTodayRecord` |
| [alertStore](src/store/alertStore.ts) | `geoface-alerts` | `verifyAlert`, `markMissed`, `getPendingAlerts` |
| [shiftStore](src/store/shiftStore.ts) | `geoface-shifts` | `addShift`, `getActiveShift`, `getEmployeeShifts` |
| [leaveStore](src/store/leaveStore.ts) | `geoface-leaves` | `submitLeave`, `approveLeave`, `rejectLeave` |
| [incidentStore](src/store/incidentStore.ts) | `geoface-incidents` | `submitIncident`, `markUnderReview`, `markResolved` |
| [notificationStore](src/store/notificationStore.ts) | `geoface-notifications` | `addNotification`, `markRead`, `markAllRead`, `getUnreadCount` |
| [auditStore](src/store/auditStore.ts) | `geoface-audit` | `log`, `getRecent`, `getByAction`, `getByDateRange` |
| [verification store](src/features/verification/store.ts) | `geoface-verification` | `startVerification`, `advanceStep`, `failStep`, `completeVerification` |
| [searchStore](src/store/searchStore.ts) | *(not persisted)* | `search`, `open`, `close` — powers admin ⌘K search |

Mutating actions return `{ success, error? }` rather than throwing, so pages can surface a message inline.

### ⚠️ Bump `STORE_VERSION` when you change seed data

This is the easiest thing to get bitten by. Stores seed themselves from [src/data/](src/data/), but the **first page load writes that seed into `localStorage`, and every later load prefers the stored copy.** Edit `src/data/shifts.ts` and your change simply won't appear — the app is reading a months-old snapshot from the browser.

[src/store/persistConfig.ts](src/store/persistConfig.ts) handles this:

```ts
export const STORE_VERSION = 1;

export function persistConfig<T>(name: string): PersistOptions<T> {
  return { name, version: STORE_VERSION, migrate: () => ({}) as T };
}
```

**Bump `STORE_VERSION` whenever you edit `src/data/` or change a persisted store's shape.** Every client then discards its stale copy and rehydrates from the current seed. There is no migration path for mock data — a version bump is a deliberate reset, which also signs users out.

---

## Domain model

[src/types/index.ts](src/types/index.ts) holds all 13 domain interfaces in one file: `User`, `Employee`, `Site`, `Shift`, `AttendanceRecord`, `Alert`, `LeaveRequest`, `Incident`, `Notification`, `AuditLogEntry`, `ActivityTimelineEvent`, `GeofenceStatus`, and `SearchResult`.

### Enums

[src/constants/enums.ts](src/constants/enums.ts) defines 13 enums as `as const` objects with a derived union type, **not** as TypeScript `enum`s:

```ts
export const ShiftStatus = {
  ACTIVE: 'active',
  UPCOMING: 'upcoming',
  COMPLETED: 'completed',
  MISSED: 'missed',
} as const;
export type ShiftStatusType = (typeof ShiftStatus)[keyof typeof ShiftStatus];
```

This gives a plain-string union that serializes cleanly to `localStorage`, needs no runtime enum object, and works with `isolatedModules`. **Follow this pattern for new enums.**

The full set: `ShiftStatus`, `AlertStatus`, `LeaveStatus`, `LeaveType`, `IncidentStatus`, `IncidentSeverity`, `AttendanceStatus`, `VerificationStatus`, `NotificationCategory`, `NotificationPriority`, `AuditAction`, `AccountStatus`, `SiteStatus`.

### Form validation

Six Zod schemas in [src/lib/validations/](src/lib/validations/), wired to react-hook-form through `zodResolver`:

| Schema | Used by |
|---|---|
| `loginSchema` | Both login pages |
| `employeeSchema` | Add/edit employee |
| `siteSchema` | Add/edit site |
| `shiftSchema` | Assign shift |
| `leaveSchema` | Employee leave request |
| `incidentSchema` | Employee incident report |

---

## Verification flow

[src/features/verification/](src/features/verification/) is the one fully self-contained vertical slice — store, types, utils, and UI in a single folder with a barrel export. **Use it as the model for future features.**

A session runs three sequential steps, created by `createInitialSteps()`:

1. **Geofence** — is the employee inside the site radius?
2. **Liveness** — a scripted prompt sequence (look straight, blink twice, turn left, turn right).
3. **Face** — match against the enrolled profile.

Each step moves through `pending → processing → verified | failed`. [VerificationFlow.tsx](src/features/verification/VerificationFlow.tsx) renders all three phases plus the result screen, and calls `onComplete(success)` when done. Step timing is driven by `VERIFICATION_TIMEOUT_MS` (1500 ms) in [src/constants/index.ts](src/constants/index.ts).

**Everything here is simulated.** No `getUserMedia`, no `geolocation`. In [VerificationFlow.tsx](src/features/verification/VerificationFlow.tsx) `isInside` is hardcoded `true` and `distance` is a fixed `35`m against a `100`m radius, so verification always succeeds. That component is the seam where real device APIs and a backend matching service would be wired in — the store, types, and result shape are already built for both outcomes, including `failStep()` and a `failureReason` on the result.

---

## Styling and theming

Tailwind CSS 4 with CSS-first configuration — there is no `tailwind.config.js`. The chain is [src/styles/index.css](src/styles/index.css) → `fonts.css` (Inter from Google Fonts) → `tailwind.css` (`@import 'tailwindcss'` + `tw-animate-css`) → [theme.css](src/styles/theme.css).

Design tokens are CSS custom properties on `:root`, exposed to Tailwind via `@theme inline`:

| Token | Value | Meaning |
|---|---|---|
| `--primary` | `#1E3A8A` | Deep navy — brand, admin sidebar |
| `--secondary` / `--success` | `#10B981` | Verified, present, approved |
| `--warning` / `--accent` | `#F59E0B` | Pending, late |
| `--danger` / `--destructive` | `#EF4444` | Failed, absent, missed, critical |
| `--info` | `#3B82F6` | In-progress states |
| `--background` | `#F7F8FA` | Page background |
| `--card` | `#ffffff` | Card surfaces |
| `--radius` | `0.75rem` | Base corner radius |

Use the semantic utilities (`bg-primary`, `text-danger`, `border-border`) rather than raw hex.

Two inconsistencies to be aware of before you copy an existing file's style:

- Employee screens use semantic tokens; **admin screens frequently hardcode values** (`bg-[#1E3A8A]`, `text-gray-900`). [ActivityTimeline.tsx](src/components/ActivityTimeline.tsx) mixes both in one file. New code should prefer tokens.
- `theme.css` defines a full `.dark` palette, but **nothing ever applies the `dark` class** — there is no theme toggle. Dark mode is effectively unimplemented.

---

## Recent cleanup

The repo previously carried a second, dead copy of the entire app: `src/app/`, the original Figma export built on state-based screen switching, superseded by the React Router structure in `src/pages/`. Nothing imported it, but it was still compiled and still shipped its dependencies.

What changed:

- **Deleted `src/app/`** — 102 files, 10,033 lines, zero inbound imports. It produced every type error in the project, including two file-casing collisions (`Button.tsx` vs `button.tsx`) that break case-sensitive filesystems.
- **Pruned dependencies** — 61 → 10 runtime packages. MUI, all of Radix, react-dnd, react-slick, embla, cmdk, vaul, sonner, date-fns, and others had no live imports. (`tw-animate-css` was kept: it's imported from CSS, not TypeScript.)
- **Versioned the persisted stores** — added [persistConfig.ts](src/store/persistConfig.ts) and applied it to all nine.
- **Extended `.gitignore`** — added `dist`, `.env*`, `*.local`.
- Removed the empty, unimported `src/styles/globals.css`; added the `typecheck` script.

| Metric | Before | After |
|---|---|---|
| `tsc --noEmit` errors | 27 | **0** |
| CSS bundle | 115.6 kB | **48.7 kB** (8.9 kB gzip) |
| JS bundle | 937.2 kB | 937.2 kB (unchanged — dead code was already tree-shaken) |
| `node_modules` | ~410 MB | **165 MB** |
| Files in `src/` | 192 | 90 |

`src/app/` remains recoverable from commit `b6efb68` if any of it is ever needed.

---

## Known limitations & next steps

**Prototype boundaries** — expected for the current stage, but blockers for real use:

- **No backend.** All data is mock and lives in `localStorage`; nothing is shared between devices or users.
- **Auth is client-side only.** Credentials are hardcoded in [src/constants/index.ts](src/constants/index.ts), and `isAuthenticated` is an editable `localStorage` value — anyone can grant themselves admin from devtools.
- **Verification is simulated.** No camera, no GPS, no face matching; it always passes. See [Verification flow](#verification-flow).

**Code health** — worth fixing:

- **Bundle size.** All 38 routes are eagerly imported, producing a 937 kB chunk. Converting to `React.lazy` would split it and finally put the unused `PageLoader` to work.
- **Orphaned components.** `PageLoader`, `LoadingScreen`, and `EmptyState` in [src/components/](src/components/) are written but imported nowhere.
- **No shared UI primitives.** The shadcn library lived in the deleted `src/app/` and was never replaced, so button and card classes are repeated inline — see the hand-written class strings in [VerificationFlow.tsx](src/features/verification/VerificationFlow.tsx#L110). Extracting a small `Button` / `Card` / `Badge` set would remove real duplication.
- **Unreachable admin pages.** `/admin/verification` and `/admin/audit-log` are routed but missing from the [AdminLayout](src/layouts/AdminLayout.tsx) sidebar.
- **Unused route constants.** `EMPLOYEE_ROUTES` and `ADMIN_ROUTES` in [src/constants/index.ts](src/constants/index.ts) are referenced nowhere — every path is hardcoded in the router and the nav arrays. Two of their entries (`/check-in/result`, `/alerts/:id/verify`) name routes that don't exist.
- **Catch-all ignores role.** `*` redirects everyone to `/login`, so a signed-in admin hitting a bad admin URL lands on the employee login.
- **Dead build config.** `figmaAssetResolver` in [vite.config.ts](vite.config.ts) resolves `figma:asset/*` to `src/assets/`, but no such imports remain and that directory doesn't exist. The root `default_shadcn_theme.css` is likewise unreferenced.
- **No tests, linter, or CI.** `npm run typecheck` is currently the only automated check.

**Deployment note:** `createBrowserRouter` uses real URLs, so any static host must rewrite unmatched paths to `index.html` or every deep link will 404 on refresh.

---

## Attributions

See [ATTRIBUTIONS.md](ATTRIBUTIONS.md). Note that the shadcn/ui components it covers lived in the deleted `src/app/` directory and are no longer part of the build.

The original admin dashboard design brief is preserved at [src/imports/pasted_text/geo-face-nexus-admin-design.md](src/imports/pasted_text/geo-face-nexus-admin-design.md). The implementation plan in [plans/](plans/) predates the React Router migration and describes a state-based navigation approach that was **not** the one adopted — treat it as history, not guidance.
