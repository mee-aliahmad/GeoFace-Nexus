# GeoFace Nexus

A workforce attendance and site-monitoring system for organizations that post staff to remote sites — security posts, construction sites, client locations, and field duties. Attendance is marked only after a three-step check: the employee is inside the site's geofence, passes a liveness check, and matches their enrolled face.

The codebase holds **two UIs in one app**:

- **Employee mobile app** — a phone-width UI (`max-w-[430px]`) for checking in, responding to session alerts, requesting leave, and filing incident reports.
- **Admin dashboard** — a desktop UI (fixed sidebar + header) for managing employees, sites, geofences, shifts, attendance, alerts, leave, and incidents.

> **Full stack.** A FastAPI + PostgreSQL backend lives in [backend/](backend/); the React app reads everything from it. Login is JWT-backed, geofencing is real haversine maths against the site's stored radius, the camera and GPS are real device APIs, and face matching runs RetinaFace + ArcFace + MiniFASNet anti-spoof under onnxruntime (`FACE_ENGINE=uniface`). A deterministic `stub` engine remains selectable for tests and local development — it verifies nobody.

---

## Setting up on a new machine

A fresh clone will **not** run on its own. `backend/.env` is gitignored — it holds a database
password and API secrets — so the first thing anyone needs is their own copy.

**Prerequisites:** Python **3.11+** · Node **18+** · a PostgreSQL database (Supabase free tier
is fine) · a Cloudinary account (optional — `STORAGE_BACKEND=local` works without one).

```bash
git clone https://github.com/mee-aliahmad/GeoFace-Nexus.git
cd GeoFace-Nexus

# 1. Backend dependencies
cd backend
python -m venv venv
./venv/Scripts/python.exe -m pip install -r requirements.txt   # Windows
# source venv/bin/activate && pip install -r requirements.txt  # macOS/Linux
```

**2. Create `backend/.env`.** Copy `.env.example` and fill in at minimum:

```ini
DATABASE_URL=postgresql://...      # your own database, see the notes below
JWT_SECRET=                        # 32+ bytes, or startup fails with an explicit error
STORAGE_BACKEND=local              # or cloudinary + the three keys
FACE_ENGINE=uniface                # or `stub` to skip model downloads
```

Generate a secret with:
`python -c "import secrets; print(secrets.token_urlsafe(48))"`

**3. Create the schema and demo data**

```bash
./venv/Scripts/python.exe -m alembic upgrade head
./venv/Scripts/python.exe -m app.seed
```

**4. Verify before running anything else**

```bash
./venv/Scripts/python.exe -m app.check_storage   # only if STORAGE_BACKEND=cloudinary
./venv/Scripts/python.exe -m pytest              # 148 tests
```

### Things that catch people out

- **Supabase:** use the **session pooler** host on port **5432**. The direct
  `db.<ref>.supabase.co` host is IPv6-only and fails to resolve on IPv4-only machines, and
  transaction mode (6543) breaks Alembic.
- **First run with `FACE_ENGINE=uniface` downloads ~27MB** of ONNX weights to
  `~/.uniface/models`, so it needs network and takes a minute. Set `FACE_ENGINE=stub` to skip
  that — but the stub verifies nobody, so never use it for anything real.
- **A different database means different face templates.** Templates are rows, not files:
  point at a new database and everyone must enrol again. Seeded employees have placeholder
  photos with no real face in them, so only the admin screens work until someone enrols.
- **Camera and GPS need HTTPS.** They are blocked on `http://LAN-IP`, so testing on a phone
  needs a tunnel — see the device-testing section.

## Quick start

Once set up, the app needs **two processes**: the FastAPI backend and the Vite dev server.
The frontend is not standalone — it reads everything from the API.

**1. Backend** (terminal 1)

```bash
cd backend
./venv/Scripts/python.exe -m uvicorn app.main:app --port 8000
```

Confirm it is healthy before starting the frontend — this must report
`"database": "connected"`:

```bash
curl http://127.0.0.1:8000/health
```

**2. Frontend** (terminal 2)

```bash
npm i
npm run dev
```

Open the URL Vite prints (default `http://localhost:5173`). Note the app uses a **hash
router**, so real URLs look like `http://localhost:5173/#/login`.

| Script | What it does |
|---|---|
| `npm run dev` | Vite dev server with HMR |
| `npm run build` | Production build to `dist/` |
| `npm run typecheck` | `tsc --noEmit` across `src/` — currently clean |

### Backend commands

| Command (from `backend/`) | What it does |
|---|---|
| `python -m uvicorn app.main:app --port 8000` | Run the API. `/docs` for Swagger UI |
| `python -m alembic upgrade head` | Apply migrations |
| `python -m alembic downgrade base` | Drop everything (verified clean) |
| `python -m app.seed --reset` | Rebuild demo data |
| `python -m app.check_storage` | Upload + read back a test image, to verify storage credentials |
| `python -m pytest` | 148 tests |

Prefix with `./venv/Scripts/` or activate the venv first:
`source venv/Scripts/activate` (Git Bash) · `.\venv\Scripts\Activate.ps1` (PowerShell).

`backend/.env` must contain `DATABASE_URL` and `JWT_SECRET` — copy `.env.example` and fill it in.
Point the frontend elsewhere with `VITE_API_URL` in a root `.env.local`; it defaults to
`http://127.0.0.1:8000`.

## Capture storage (Cloudinary)

Every face frame the employee app captures — check-in, check-out, and each session
alert response — is uploaded and its reference stored on the row it belongs to, so the
admin attendance detail screen can show the photo behind each timeline entry.

`STORAGE_BACKEND` picks where the bytes live:

| Value | Where frames go | Use when |
|---|---|---|
| `local` (default) | `backend/storage/`, gitignored | Development. Lost on redeploy |
| `cloudinary` | Your Cloudinary account | Deployed, or testing from a phone |

Reads always follow the stored reference, not the current setting, so switching backends
leaves existing captures readable.

### Setting up Cloudinary

1. **Create a free account** at [cloudinary.com](https://cloudinary.com/users/register_free).
   The free tier is far more than this project needs.

2. **Copy your credentials.** Dashboard → the **Product Environment Credentials** panel on
   the landing page (or ⚙ **Settings → API Keys**). You need three values:
   `Cloud Name`, `API Key`, `API Secret`. Click the eye icon to reveal the secret.

3. **Put them in `backend/.env`** — not `.env.example`, and never commit them:

   ```ini
   STORAGE_BACKEND=cloudinary
   CLOUDINARY_CLOUD_NAME=your-cloud-name
   CLOUDINARY_API_KEY=123456789012345
   CLOUDINARY_API_SECRET=your-api-secret
   CLOUDINARY_FOLDER=geoface-nexus
   CLOUDINARY_DELIVERY_TYPE=authenticated
   ```

   The API secret signs uploads. Anyone holding it can write to your account, so it stays
   server-side — it is never sent to the browser.

4. **Verify it works** before relying on it:

   ```bash
   cd backend && python -m app.check_storage
   ```

   This uploads a test image, reads it back, and compares the bytes. A wrong API secret
   fails here with a 401 instead of silently failing on someone's first check-in.

5. **Restart the API.** Settings are read once per process.

Nothing else changes: existing rows keep working, and new captures get Cloudinary URLs.

### Why `authenticated` delivery

These are photographs of employees' faces. With the default `upload` delivery type, a
Cloudinary asset is served to anyone who has the URL — no login, no expiry. Setting
`CLOUDINARY_DELIVERY_TYPE=authenticated` means the URL only works with Cloudinary's
signature on it.

The app never hands that URL to the browser regardless. `GET /attendance/marks/{id}/evidence`
and `GET /alerts/{id}/evidence` check the caller's role first — admins see anyone's capture,
employees only their own — then stream the bytes back. The stored URL never leaves the server.

### What lands in Postgres

The Cloudinary URL, on the row the capture belongs to:

| Table | Column | Holds |
|---|---|---|
| `attendance_evidence` | `image_url` | The check-in / check-out frame |
| `face_verification` | `captured_image_url` | The same frame, against the match result |
| `alert_response` | `image_url` | The frame answering a session alert |
| `face_template` | `enrolled_image_url` | The enrolment reference, for side-by-side comparison |

Seeded demo captures are generated placeholder graphics, not photographs of anyone. They
are stored under a `seed-` folder and the detail screen labels them as synthetic so they
are never mistaken for evidence.

## Demo credentials

Created by the seed script ([backend/app/seed.py](backend/app/seed.py)) and checked by the API — `POST /auth/login` verifies a bcrypt hash and returns a JWT.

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
| Routing | React Router 7.13 (`createHashRouter`) |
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
    index.tsx           Every route + catch-all, in one createHashRouter call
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
| `/admin/reports` | Seven report types, CSV and PDF export |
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

**The server decides, not the client.** [VerificationFlow.tsx](src/features/verification/VerificationFlow.tsx) uses the real `getUserMedia` and `geolocation` APIs, then POSTs the captured frame and GPS fix to the backend. Everything the flow shows on-device — the step animation, the client's own liveness guess — is advisory. `POST /check-in` re-runs the geofence, anti-spoof and face match on the frame that actually arrived and returns the verdict, so a tampered client cannot mark itself present.

Session alert responses go to `POST /alerts/{id}/respond`, which runs the same three checks. They are deliberately **not** attendance marks: an alert answer used to be posted as a check-in, which overwrote the day's real check-in time.

The face engine itself is pluggable (`FACE_ENGINE`), and currently defaults to `stub` — see [Known limitations](#known-limitations--next-steps).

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

- **Face matching is a stub.** `FACE_ENGINE=stub` is a deterministic stand-in, not a real model: it keys identity off the frame's leading bytes. The geofence, anti-tamper and evidence capture around it are real. DeepFace needs Python 3.12 (no TensorFlow wheels for 3.14); the engine interface is in [backend/app/services/face/](backend/app/services/face/) and swapping it changes nothing above that seam.

**Code health** — worth fixing:

- **Bundle size.** All 38 routes are eagerly imported, producing a 937 kB chunk. Converting to `React.lazy` would split it and finally put the unused `PageLoader` to work.
- **Orphaned components.** `PageLoader`, `LoadingScreen`, and `EmptyState` in [src/components/](src/components/) are written but imported nowhere.
- **No shared UI primitives.** The shadcn library lived in the deleted `src/app/` and was never replaced, so button and card classes are repeated inline — see the hand-written class strings in [VerificationFlow.tsx](src/features/verification/VerificationFlow.tsx#L110). Extracting a small `Button` / `Card` / `Badge` set would remove real duplication.
- **Unused route constants.** `EMPLOYEE_ROUTES` and `ADMIN_ROUTES` in [src/constants/index.ts](src/constants/index.ts) are referenced nowhere — every path is hardcoded in the router and the nav arrays. Two of their entries (`/check-in/result`, `/alerts/:id/verify`) name routes that don't exist.
- **Catch-all ignores role.** `*` redirects everyone to `/login`, so a signed-in admin hitting a bad admin URL lands on the employee login.
- **Dead build config.** `figmaAssetResolver` in [vite.config.ts](vite.config.ts) resolves `figma:asset/*` to `src/assets/`, but no such imports remain and that directory doesn't exist. The root `default_shadcn_theme.css` is likewise unreferenced.
- **No tests, linter, or CI.** `npm run typecheck` is currently the only automated check.

**Deployment note:** `createHashRouter` keeps routes after a `#`, so no static host needs an SPA rewrite rule and deep links survive a refresh. This is also what makes the app work when packaged with Capacitor, where pages load from `file://`.

---

## Attributions

See [ATTRIBUTIONS.md](ATTRIBUTIONS.md). Note that the shadcn/ui components it covers lived in the deleted `src/app/` directory and are no longer part of the build.

The original admin dashboard design brief is preserved at [src/imports/pasted_text/geo-face-nexus-admin-design.md](src/imports/pasted_text/geo-face-nexus-admin-design.md). The implementation plan in [plans/](plans/) predates the React Router migration and describes a state-based navigation approach that was **not** the one adopted — treat it as history, not guidance.
