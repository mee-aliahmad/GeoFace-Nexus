# GeoFace Nexus — Project Documentation

A geofenced, face-verified employee attendance system. Employees check in from a mobile
app; the system confirms they are **physically at an assigned site** (GPS geofence), that a
**live person** is present (liveness), and that it's **the right person** (face match). Admins
manage employees, sites, shifts, and monitor attendance from a web dashboard.

> **Status:** final-year project (FYP). Taking an existing frontend-only prototype to a
> production v1 MVP. This document is the single reference for scope, architecture, data,
> screens, and conventions.

> **UI is fixed.** The existing employee + admin UI is authoritative and is **not** being
> redesigned. The backend and API conform to what the UI already expects (see §5.4 naming map).

---

## 1. Overview & Goals

| | |
|---|---|
| **What** | Attendance system with geofence + face verification + liveness |
| **Users** | Employees (mobile app) and Admins (web dashboard) — one React codebase, two UIs |
| **Starting point** | Frontend-only prototype: mock arrays in localStorage, verification simulated |
| **v1 goal** | Real FastAPI + Postgres backend, real auth, real check-in (GPS + liveness + face match), employee app installable on Android + iPhone, admin on web |


The core value is a **trustworthy** check-in: an employee cannot mark attendance from home,
with a photo, or on behalf of a colleague.

---

## 2. Scope

### In scope (v1)
- FastAPI + PostgreSQL backend with real JWT auth and server-enforced roles.
- Frontend wired to the API (mock/localStorage removed).
- Push notifications.
- Real check-in: GPS geofence + MediaPipe liveness + server-side face match.
- Face enrollment (3-angle capture → stored template).
- Employee app on **Android** (Capacitor APK, sideloaded) and **iPhone** (installed PWA in Safari).
- Admin dashboard deployed to **web**.
- Reports + CSV export, settings, audit log.
- Baseline biometric security (encrypted templates, consent, HTTPS).

### Descope order (if time runs short)

1. Notifications polish → 2. Admin CRUD to read-only → 3. Tests to a single smoke test.

**Never cut:** real auth, the check-in loop, the deploy.

---

## 3. System Architecture

One React codebase builds to two delivery targets; both talk to one backend.

```
          EMPLOYEE APP                        ADMIN DASHBOARD
   Android APK  /  iOS PWA (Safari)              Web (browser)
   MediaPipe · camera · GPS                      Recharts · tables
              \                                   /
               \                                 /
                \        HTTPS + JWT            /
                 \                             /
                  ▼                           ▼
        ┌───────────────────────────────────────────┐
        │            FastAPI backend (Python)         │
        │  auth (JWT) · REST API · verification        │
        │  geofence check · DeepFace match + anti-spoof│
        └───────────────────────────────────────────┘
                 │                         │
                 ▼                         ▼
        PostgreSQL (Supabase)      Object storage
        records, templates,        face frames,
        audit                      evidence
```

### 3.1 Check-in flow (the core loop)

1. **Sign in** — employee logs in; FastAPI returns a JWT carried on every request.
2. **On-device checks** — the phone reads GPS and MediaPipe runs the liveness challenge
   (detect face → blink → turn). All local; no network round-trip.
3. **Capture** — after liveness passes, one face frame + GPS + context (site/shift) is sent
   to the server.
4. **Verify (server, authoritative)** — geofence (point-in-radius) → DeepFace passive
   anti-spoof → embedding match vs the stored template.
5. **Record** — result written to Postgres, evidence frame to object storage, action to audit.
6. **Admin monitors** — the dashboard reads the same API; attendance/alerts show live.

**The server verdict is authoritative.** The client's "liveness passed" flag is a hint only;
the server re-runs the passive anti-spoof on the received frame, because a tampered app could
claim anything.

### 3.2 Enrollment flow (once per employee)

Capture 3 angles → DeepFace generates an embedding → stored (encrypted) as that employee's
`face_template`. Every future check-in matches against it.

---

## 4. Technology Stack (v1)

### Frontend — one React codebase, both UIs
- React 18 + TypeScript · Vite · Tailwind CSS 4
- React Router 7 — `createHashRouter` (required inside the packaged app)
- Zustand (state) · Recharts (admin charts) · react-hook-form + Zod (forms) · lucide-react (icons)
- Structure: admin screens in `src/pages/admin/`, layouts in `src/layouts/`, shared types in
  `src/types/index.ts`. (Legacy `src/app/` was deleted — do not recreate; no Radix/shadcn/MUI.)

### Employee app delivery
- **Capacitor** → Android debug/signed **APK**, sideloaded to phones (no Play account).
- **iOS** → same web build opened in Safari → **Add to Home Screen** (installed PWA), no Mac,
  no Apple account.
- Device access: `@capacitor/geolocation` + `@capacitor/camera` on Android; `getUserMedia`
  + Geolocation API on the iOS PWA (**both require HTTPS**).

### Backend / API
- **FastAPI** (Python) · SQLAlchemy + Alembic · **PostgreSQL** on **Supabase**
  (session pooler connection, IPv4, port 5432).
- **JWT** auth (`fastapi-users`), roles enforced server-side.
- Object storage for capture evidence, behind one interface (`app/services/storage.py`)
  with two backends selected by `STORAGE_BACKEND`: `local` (files under `backend/storage/`,
  the working default) and `supabase` (private buckets, once they exist). Face *templates*
  are not stored here — they live encrypted in `face_template.template_data`.

### Verification engine
- **MediaPipe** (on-device): face landmarks, quality gating, active liveness (blink/turn).
- **DeepFace** (server): matching via ArcFace/Facenet512 + built-in passive anti-spoof.
- **TensorFlow** — DeepFace runtime.

### Deployment
- Admin + employee web → Vercel / Netlify / Cloudflare (HTTPS; also serves the iOS PWA).
- Backend + ML → Railway / Render / Fly (CPU is enough at v1 volume; no GPU).

---

## 5. Data Model

Schema follows the project ERD. **UUID primary keys** everywhere (avoids ID enumeration on a
biometric system). Enum values match `src/types/index.ts`. All datetimes are `timestamptz`
except calendar dates (`DATE`) and clock times (`TIME`).

### 5.1 Identity, location & scheduling core (Day 2)

**user** — `user_id` PK · name · email (unique) · password_hash (null) · phone_no · role · status · avatar_url (null) · created_at
**admin_profile** — `admin_id` PK = FK→user (1:1, cascade) · designation · department
**employee_profile** — `employee_id` PK = FK→user (1:1, cascade) · employee_code (unique) · designation · department · joining_date · status · **assigned_site_id** FK→site (null, set null)
**site** — `site_id` PK · site_name · address · latitude · longitude · status · **geofence_radius_meters** (int, null) · supervisor_id FK→user (null)
**shift** — `shift_id` PK · site_id FK→site · assigned_by FK→user (admin) · assigned_to FK→user (employee) · shift_date (DATE) · start_time (TIME) · end_time (TIME) · shift_status · notes (null)

> The separate `geofence` table was **folded into `site`** — the geofence center is the site's
> own lat/lng, so only the radius remained. One fewer join on the check-in hot path.

### 5.2 Attendance & verification cluster

**attendance** — `attendance_id` PK · employee_id FK · shift_id FK · site_id FK · mark_type · mark_time · latitude · longitude · gps_accuracy · attendance_status · verification_status · created_at
**face_verification** — `verification_id` PK · attendance_id FK · captured_image_url · match_score · verification_result · verified_at
**liveness_check** — `liveness_id` PK · verification_id FK · blink_detected · movement_detected · liveness_score · liveness_result
**anti_tamper_check** — `tamper_check_id` PK · attendance_id FK · device_time · server_time · time_difference_sec · gps_accuracy · risk_status · remarks
**attendance_evidence** — `evidence_id` PK · attendance_id FK · image_url · location_proof · device_info · uploaded_at
**face_template** — `face_template_id` PK · employee_id FK · **template_data (encrypted bytea)** · enrolled_image_url · created_at

### 5.3 Operations

**alert** — `alert_id` PK · employee_id FK · attendance_id FK (null) · alert_type · message · alert_time · alert_status
**alert_response** — `response_id` PK · alert_id FK · employee_id FK · response_time · response_message · response_status
**leave_request** — `leave_id` PK · employee_id FK · leave_type · start_date · end_date · reason · leave_status · submitted_at · reviewed_by FK→user (admin, null)
**incident_report** — `incident_id` PK · employee_id FK · site_id FK · title · description · incident_time · location · report_status · reviewed_by FK→user (admin, null)
**report** — `report_id` PK · generated_by FK→user (admin) · report_type · start_date · end_date · generated_at · report_file_url
**notification** — `notification_id` PK · user_id FK · message · notification_type · sent_time · read_status
**audit_log** — `log_id` PK · user_id FK · action · module_name · description · timestamp

### 5.4 Enums

- `role_enum`: employee, admin
- `status_enum` (shared by user, employee_profile, site): active, inactive
- `shift_status_enum`: active, upcoming, completed, missed
- Attendance/verification/alert/leave/incident statuses: define value sets to match the
  corresponding TS enums in `src/types/index.ts` (Postgres ENUM or VARCHAR + CHECK).

### 5.5 DB ↔ API naming map (UI is fixed — the API adapts)

The database stays snake_case; the API's Pydantic response schemas alias to the camelCase the
frontend already expects. **No table renames.**

| DB column | API / frontend field |
|---|---|
| `phone_no` | `phone` |
| `site_name` | `name` |
| `shift_date` | `date` |
| `shift_status` | `status` |
| `joining_date` | `joinDate` |
| `user_id`/`site_id`/… (UUID) | `id` (opaque string) |
| `employee_code` (e.g. EMP001) | `employeeCode` |

Frontend `id` is treated as an opaque UUID string; anywhere it displayed the "EMP001" form,
it uses `employeeCode`. Fields the UI renders that map to added columns: `avatar` → `avatar_url`,
site `supervisor` → `supervisor_id` (name via join), shift `notes` → `notes`.

---

## 6. UI Screens (existing — do not change)

Documented as built. Each screen is wired to the API on its build day; none are redesigned.

### 6.1 Employee (requires `employee`)

| Route | Screen | Data it uses |
|---|---|---|
| `/permissions` | Camera/location permission priming | device permissions (native + PWA) |
| `/dashboard` | Home: today's shift, quick actions | today's shift + attendance summary |
| `/shifts`, `/shifts/:id` | Shift list & detail | shift |
| `/check-in` | Check-in entry point | verification/check-in |
| `/check-in/verify` | Full-screen verification flow (no bottom nav) | GPS + MediaPipe + `/check-in` |
| `/attendance-history` | Past attendance records | attendance |
| `/alerts`, `/alerts/:id` | Session alerts & detail | alert |
| `/leave` | Leave requests + new-request form | leave_request |
| `/incidents`, `/incidents/new` | Incident reports + filing form | incident_report |
| `/profile` | Employee profile | user + employee_profile (`me`) |
| `/notifications` | Notification feed | notification |
| `/help` | Help / FAQ | static (no backend) |

### 6.2 Admin (requires `admin`)

| Route | Screen | Data it uses |
|---|---|---|
| `/admin/dashboard` | Summary cards, attendance chart, recent activity | `/admin/summary` aggregation |
| `/admin/employees` | Employee table with filters | employee_profile |
| `/admin/employees/new`, `/edit/:id` | Add / edit employee form | employee_profile |
| `/admin/employees/:id` | Employee detail + activity timeline | employee_profile + audit/attendance |
| `/admin/employees/face-enroll` | Face enrollment capture | `/enroll` → face_template |
| `/admin/sites`, `/admin/sites/:id` | Sites + geofences | site |
| `/admin/sites/new` | Add site with geofence radius | site |
| `/admin/shifts`, `/admin/shifts/assign` | Shift management & assignment | shift |
| `/admin/attendance` | Attendance monitoring | attendance |
| `/admin/alerts` | Session alerts | alert |
| `/admin/leaves` | Leave approvals (approve/reject) | leave_request |
| `/admin/incidents` | Incident reports | incident_report |
| `/admin/verification` | Verification monitoring — **link into sidebar** | face_verification/attendance log |
| `/admin/reports` | Reports + CSV export | report endpoints |
| `/admin/audit-log` | Audit trail — **link into sidebar** | audit_log |
| `/admin/notifications` | Admin notification feed | notification |
| `/admin/settings` | Profile, company, alert config, attendance rules, password | settings endpoints |

> `/admin/verification` and `/admin/audit-log` exist but aren't linked in the sidebar — the
> routing/link fix is a build-plan task, not a redesign.

---

## 7. API Surface

REST, JSON, JWT-authenticated (except login). Roles enforced server-side. Endpoint groups:

- **Auth** — `POST /auth/login`, `GET /auth/me`
- **Employees** — CRUD under `/employees`
- **Sites** — CRUD under `/sites` (includes geofence radius)
- **Shifts** — CRUD + `/shifts/assign`
- **Attendance** — list/history + record
- **Check-in / Enroll** — see contract below
- **Alerts** — list + responses
- **Leave** — list + approve/reject
- **Incidents** — list + create + review
- **Reports** — filtered report endpoints + CSV export
- **Notifications** — feed + read state
- **Audit** — `/admin/audit-log`
- **Admin summary** — `/admin/summary` (dashboard aggregation)
- **Settings** — config + password change

### 7.1 Check-in & enroll contract

`POST /enroll` (multipart, JWT) — 3 face frames + employee id → server generates and stores the
encrypted embedding template. Returns `{ enrolled: true, employeeId }`.

`POST /check-in` (multipart, JWT):
- `frame`: one cropped JPEG (the still captured after MediaPipe passes); 2–3 optional for robustness
- `location`: `{ lat, lng, accuracy, timestamp }`
- `context`: `{ siteId, shiftId }`
- `livenessPassed`: boolean (hint only — server re-runs passive anti-spoof)

Server: geofence (point-in-radius vs site) → DeepFace passive anti-spoof on `frame` →
embedding + match vs stored template → write attendance + audit.
Returns: `{ status: "verified" | "failed" | "outside_geofence", distanceM, matchScore }`.

The server-side anti-spoof step sits behind a **pluggable interface** so the v2 DINOv2 model
swaps in without changing the endpoint.

---

## 8. Verification Pipeline (detail)

| Step | Where | Tech | Notes |
|---|---|---|---|
| Quality + landmarks | Device | MediaPipe | face present, centered, lit |
| Active liveness | Device | MediaPipe | blink + head-turn challenge |
| Capture | Device | camera | one still frame after liveness passes |
| Geofence | Server | haversine | point-in-radius vs site lat/lng + radius |
| Passive anti-spoof | Server | face engine | re-run on the received frame; the client's `livenessPassed` is a hint only |
| Embedding + match | Server | face engine | cosine distance vs the stored template |
| Record | Server | Postgres | attendance + face_verification + liveness_check + anti_tamper_check |

### 8.1 Match threshold

`FACE_MATCH_THRESHOLD` = **0.40 cosine distance** (lower is stricter; a match
requires `distance <= threshold`). This is ArcFace's conventional operating
point and is a setting, not a constant — tune it against real enrolments before
the demo. Distance rather than similarity because that is what ArcFace and
DeepFace report natively.

### 8.2 Engine selection

The server-side face work sits behind `FaceEngine` (`app/services/face/base.py`)
so the model is swappable. `FACE_ENGINE` selects:

| Value | Engine | Notes |
|---|---|---|
| `stub` | deterministic, no model | **default**; what CI uses. Verifies nobody — logs a warning when active |
| `deepface` | ArcFace/Facenet512 + MiniFASNet | the target. Needs TensorFlow, which has **no wheels for Python 3.14** — run the backend on 3.12 to enable |
| `onnx` | onnxruntime + ArcFace ONNX | fallback that does install on 3.14 |

The v2 DINOv2 anti-spoof model drops in behind the same interface.

## 9. Security & Privacy

- **Auth** — real JWT; roles checked **server-side** on every mutating endpoint (the prototype's
  devtools-editable client auth is removed).
- **IDs** — UUID PKs prevent record enumeration.
- **Biometric data** — `face_template.template_data` stored **encrypted** (bytea), not raw
  photos where avoidable; explicit **consent** at enrollment; deletion path.
- **Transport** — HTTPS everywhere (also required for the iOS PWA's camera/GPS).
- **Anti-fraud** — server-authoritative verdict; anti-tamper check (device vs server time, GPS
  accuracy) guards against spoofing/replay; server-side, tamper-evident **audit log**.
- **Secrets** — `DATABASE_URL` and keys in `backend/.env` (gitignored); `.env.example` tracked.

---

## 10. Deployment & Device Testing

- **Admin + employee web** → static host (Vercel/Netlify/Cloudflare), HTTPS, SPA rewrite. The
  employee web URL is also what the iPhone opens as a PWA.
- **Backend + ML** → managed host (Railway/Render/Fly).
- **Android** → build APK (`npx cap run android` for dev; Build APK for sideloading). Share the
  `.apk`, enable "install unknown apps", install. No Play account.
- **iPhone** → open the deployed employee URL in Safari → Add to Home Screen (installed PWA).
  No Mac, no Apple account. (Native iOS only if a Mac is borrowed — free 7-day provisioning.)
- **HTTPS is mandatory** for the PWA path: browser camera/GPS are blocked over plain
  `http://LAN-IP`; use the deployed host or a cloudflared/ngrok tunnel for local device tests.

---

## 11. Build Plan (summary)

| Phase | Focus |
|---|---|
| 1 | Backend foundation: DB connection, data model, migrations, auth |
| 2 | API surface + wire the Zustand stores to it |
| 3 | Real check-in loop + Capacitor Android with live GPS/camera |
| 4 | Security, reports/CSV, deploy, Android APK + iOS PWA |
| 5 | Bug bash, smoke tests + CI, demo seed, docs, buffer |

The Zustand stores are the API seam (swap mock internals for API calls, keep the
`{success, error}` return shape); pages are not rewritten.

---

## 12. Current Status

- **Backend skeleton ✅** — FastAPI + Supabase Postgres. `GET /health` returns 200 /
  `"database": "connected"`. Committed on `feat/backend-setup`; `.env` never entered git history.
- **Data model ✅** — all 18 tables across two migrations (`519aab0640fd` core,
  `d5d3388c57c2` attendance + operations). 14 Postgres enums, values matched to
  `src/constants/enums.ts`. `upgrade head → downgrade base → upgrade head` verified clean, with
  no orphaned enum types in either direction.
- **Auth ✅** — bcrypt + JWT (`pyjwt`). `POST /auth/login` (email for admins, employeeCode for
  employees), `GET /auth/me`, `POST /auth/change-password`. Role gating verified: employee gets
  403 on admin routes; tampered and foreign-signed tokens rejected; login failures are
  indistinguishable between bad password and unknown user.
- **API ✅** — 26 paths: employees, sites, shifts, attendance, alerts, leave, incidents,
  notifications, audit-log, admin summary, check-in, enroll. Responses aliased to the camelCase
  the UI expects (§5.5) and diffed field-by-field against `types/index.ts`.
- **Check-in loop ✅** — geofence (haversine) → anti-spoof → embedding match, server-authoritative.
  Verified end to end: genuine face inside fence → `verified`; impostor → `failed`; 8.2km away →
  `outside_geofence`; 1-hour device clock skew → `failed` on anti-tamper. Templates encrypted
  at rest (Fernet, key derived from `JWT_SECRET` via HKDF).
- **Delivery ✅ (partial)** — router switched to `createHashRouter`; `/admin/verification` and
  `/admin/audit-log` linked into the sidebar.

- **Seed ✅** — `python -m app.seed [--reset]` builds 8 sites, 8 supervisors, 10 employees,
  20 shifts, attendance for completed shifts, leave/incidents/alerts/notifications and 39 audit
  entries. Shift dates are relative to today (the mock file's June dates would leave "today's
  shift" empty), and face templates are enrolled so seeded employees can pass `/check-in`.
- **Capture evidence ✅** — every check-in and check-out stores the frame it verified, including
  rejected and outside-geofence attempts (a refused attempt is the one worth reviewing). Served
  through `GET /attendance/marks/{id}/evidence`, `GET /alerts/{id}/evidence` and
  `GET /employees/{id}/face-reference`, each `private, no-store` + `nosniff`, admins for anyone
  and employees only for themselves. Surfaced as "View Picture" on the admin attendance detail
  timeline, beside the enrolled reference photo. Seeded rows carry generated placeholders under a
  `seed-` key prefix and are labelled synthetic in the UI, so demo data is never mistaken for a
  photograph of a person.
- **Session alerts verify for real ✅** — `POST /alerts/{id}/respond` is multipart (frame +
  location) and runs the same three checks a check-in does, sharing one implementation in
  `app/services/verify.py`. It previously set `location/face/liveness_verified = True`
  unconditionally, so a "verified" alert proved only that someone holding the token pressed a
  button. The client also used to answer alerts by posting to `/check-in`, which filed a second
  check-in mark and overwrote the day's real check-in time.
- **Tests ✅** — 69 pytest tests: geofence maths, auth + role gating, per-endpoint response
  contracts diffed against `types/index.ts`, every check-in verdict, and evidence storage +
  retrieval + cross-employee access.
- **Frontend wired ✅** — `src/lib/api.ts` (JWT fetch wrapper) plus 10 API-backed stores.
  `useHydrateStores` loads them once from both layouts, so pages read the same arrays as before
  and were not rewritten. New `employeeStore`/`siteStore` replace the direct `@/data` imports in
  10 admin/employee pages. `auditStore` is now read-only — the trail is server-written (§9), so a
  client-writable log was both forgeable and duplicative.

**Not yet done**

- Reports/CSV export and settings endpoints (§7) not built.
- PWA manifest and Capacitor config not built.
- `activityTimelineEvents` on the employee-detail screen is still mock — no endpoint for it yet.
- `FACE_ENGINE=stub`: face matching is **simulated**. Install Python 3.12 to enable DeepFace.
- `STORAGE_BACKEND=local`: evidence sits on the app server's disk, so it does not survive a
  redeploy and is not replicated. The Supabase adapter is written; it needs the buckets from
  Gate 2 to be switched on.
- Incident reports still have no evidence upload — only attendance and alerts capture frames.
- `README.md` still describes the repo as a frontend-only prototype with no backend. It predates
  all of the above and needs a rewrite.

---

## Appendix — Repo Layout & Conventions

```
/ (frontend, existing)
  src/
    pages/admin/        admin screens
    layouts/            AdminLayout, etc.
    types/index.ts      shared types (enum source of truth)
    store/              Zustand stores (the API seam)
    ...VerificationFlow.tsx
backend/
  app/
    main.py             FastAPI app, CORS, routers
    core/config.py      pydantic-settings (reads backend/.env)
    db/session.py       engine + SessionLocal + get_db
    db/base.py          DeclarativeBase
    models/             enums.py, user.py, site.py, shift.py, __init__.py
    api/routes/         health.py, ...
  alembic/              env.py imports Base.metadata; DATABASE_URL is the single source
  .env / .env.example   secrets gitignored; example tracked
  requirements.txt
```

**Conventions:** UUID PKs; `timestamptz` for instants; Postgres enums match `types/index.ts`;
DB snake_case, API camelCase via Pydantic aliases; new UI code uses semantic Tailwind tokens
(`bg-primary`, `text-danger`) not hex; one commit per build-day, scoped to what changed.
