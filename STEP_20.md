# Step 20 · Authentication and access control

26 December 2026 · Base commit `f23a1aa14cef86dbeffb2c17fc52c1f769e2535b` · Local source package

This ZIP contains the full client and server source, both lockfiles, the requirements checklist and the original design and progress files. The changes have no Git commit yet. The developer's original progress file is unchanged by request. No credentials, database records, generated builds or installed packages are included.

## Start safely on Windows

Keep the archive outside the working project. Extract once into a new directory named `E:\projects\Smart-Waste-Step20`. Stop local development servers before applying files. Use a PowerShell terminal in VS Code. Run each stage separately. Stop on errors and keep your private environment file local.

### 1. Check the project without changing its files

```powershell
Set-Location -LiteralPath "E:\projects\smart-waste-platform"
node "E:\projects\Smart-Waste-Step20\apply-step20.mjs" --check
```

The helper checks the expected commit, working tree and files against the package. Existing edits or conflicting new files cause a stop. If the check fails, review the message before continuing. Do not reset your project to clear an error.

### 2. Apply only after the check passes and you are ready

```powershell
Set-Location -LiteralPath "E:\projects\smart-waste-platform"
node "E:\projects\Smart-Waste-Step20\apply-step20.mjs" --apply
git --no-pager status --short
```

The helper repeats its checks and writes just the changed source files, checklist and this record. It leaves `server/.env` alone. It does not stage files or modify Git history. The helper itself stays in the extracted directory.

### 3. Check the backend

```powershell
Set-Location -LiteralPath "E:\projects\smart-waste-platform\server"
npm ci
npm run typecheck
npm run build
npm test
```

Run one command at a time. The test suite starts temporary MongoDB replica sets. The first run can download a MongoDB binary. The full test command disables live Cloudinary operations. For a focused rerun, use `npm run test:access`. No Admin setup is required.

### 4. Check the frontend

```powershell
Set-Location -LiteralPath "E:\projects\smart-waste-platform\client"
npm ci
npm run lint
npm run build
```

### 5. Start both apps in separate PowerShell terminals

Terminal 1

```powershell
Set-Location -LiteralPath "E:\projects\smart-waste-platform\server"
npm run dev
```

Terminal 2

```powershell
Set-Location -LiteralPath "E:\projects\smart-waste-platform\client"
npm run dev
```

Open http://localhost:3000. Keep both origins on localhost. The server uses the existing ignored environment file, with CLIENT_URL set to http://localhost:3000 and BETTER_AUTH_URL set to http://localhost:5000. The client defaults to http://localhost:5000 for the API. Use the same hostname for the session cookie. Production hosting on separate domains needs its own cookie and routing setup. Never put a secret in a NEXT_PUBLIC variable.

Try a guest visit to /admin/dashboard, then check email login and logout. Try Google sign-in with the existing Google test account. Check your own dashboard and try a different role's URL. A new database should show an empty list. Do not rerun the initial Admin setup or change a real account's role to test access.

## What changed

- The browser keeps a Better Auth session. Protected calls use a short-lived JWT from /api/auth/token. The server checks the bearer token, its issuer, audience, timestamps, user and current session. It reads the role and active status from MongoDB on every protected API call. Logout invalidates that session's outstanding tokens.
- Customers see their own requests. Operators see assigned requests. Admins see all requests. List counts, search, sorting, pagination and details use the same scope. The request module reads existing records. It does not create pickups, change statuses or assign staff.
- Users have a landing page, sign-up, login, error and recovery pages, role dashboards and logout. Customers can edit name and phone. The dashboard cards show counts from the database. Pending review means REQUESTED. Awaiting schedule means APPROVED.
- Protected endpoints under /api/v1 include GET and PATCH /me, GET /dashboards/customer, /dashboards/operator and /dashboards/admin, GET /requests and GET /requests/:id. The health endpoint remains public.

## Test record

Linux, Node 24.24.0, MongoDB 7.0.28 temporary replica sets and Chromium 158. The test environment used a system MongoDB binary with diagnostic collection and Unix sockets disabled. This setting is local to the test environment. The package keeps the normal Windows test configuration.

| Check | Result |
|---|---|
| Server type check and production build | Passed |
| Backend test suite | 76 total, 74 passed, 0 failed, 2 live Cloudinary operations skipped |
| New access suite | All 11 passed, including nine role and dashboard combinations, missing or invalid tokens, expiration, logout, inactive accounts, ownership and reassignment |
| Client clean install, lint and production build | Passed. npm reported an ESLint peer dependency warning during installation. |
| Browser checks with isolated accounts and fixtures | Guest redirects, all three role redirects and denials, menu logout, wrong password, registration, empty state, recovery links, 404 and profile persistence passed |
| Browser checks with nine temporary pickup records | Admin saw nine, Customer saw eight and Operator saw six. Counts, drill-down, filtering, search, date order and pagination passed for the exercised paths. |
| Layout checks | Desktop 1366 × 850, Customer dashboard and profile at 375 × 820, registration and empty state at 360 × 800. Physical devices and tablets remain open. |

## Evidence for the checklist

| Requirement IDs | Evidence in this version |
|---|---|
| REQ-3.01–3.10, 3.15–3.16, 3.18 | Registration, email login and logout, seed and access test files. Browser form input, missing fields, duplicates, password hash verification and role-change restrictions. |
| REQ-3.19, 3.22–3.32, 9.05–9.06 | Access tests and browser runs across all three dashboards. The private APIs require the bearer header. The browser successfully loaded details and saved profile changes through those APIs. |
| REQ-5.1.01–5.1.05, 5.1.08, 5.1.64, 5.1.76–5.1.77 | Customer-only dashboard and counts, recent requests, own vs other Customer reads, profile save and reload. |
| REQ-5.2.01–5.2.02, 5.2.04, 5.2.06, 5.3.01, 5.3.04–5.3.07 | Role guards and scoped dashboard card values checked against temporary records. |
| REQ-8.08, 8.10–8.11 | Missing route, /unauthorized with login link, guest redirects and /access-denied. |
| REQ-10.03–10.04, 10.06–10.09 | DaisyUI and Tailwind production output and rendered forms. Better Auth MongoDB adapter, bearer tokens and role middleware exercised by the access suite. |

The checklist preserves 508 checkpoints and 345 proposed scenarios. Backend test totals are separate from the scenario list. The read-access checks cover scenarios 9/T-14 through 9/T-21. Further modules need their own ownership and authorization tests. The existing eight baseline checks are retained. This package has no final acceptance audit.

## Remaining work

Windows integration, live Google OAuth with the new UI, Cloudinary, Atlas and deployment still need confirmation. Public pages, Operator provisioning, administrative catalogs, pickup creation and changes, payments, processing, reports, notifications and the recycling assistant are outstanding. The next proposed development step is Admin-only Operator management. For a two-day demonstration, prioritize the path from one Customer pickup through Admin assignment to Operator collection. Keep incomplete requirements open.
