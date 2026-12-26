# Step 21 · Admin management of Operators

26 December 2026 · Built from the Step 20 package for Git commit `ed66a5b03ba4aa5424dc0e3f92684823d81d010f`.

## Windows installation

Keep the extracted folder separate from your Git repository. The helper checks the expected Git commit, local edits and package files. It preserves ignored configuration and your current Git history. It never stages, commits or pushes.

### 1. Extract and check

Use PowerShell in VS Code. The destination should be a new folder. Run each step separately and stop if you see an error.

```powershell
Expand-Archive -LiteralPath "D:\download\downloads are here\Smart-Waste-Step21.zip" -DestinationPath "E:\projects\Smart-Waste-Step21" -ErrorAction Stop
Set-Location -LiteralPath "E:\projects\smart-waste-platform"
node "E:\projects\Smart-Waste-Step21\apply-step21.mjs" --check
```

### 2. Apply after the check passes

Stop the two development servers with Ctrl+C before applying. Run this from the project root.

```powershell
node "E:\projects\Smart-Waste-Step21\apply-step21.mjs" --apply
git --no-pager status --short --untracked-files=all
```

Both dependency manifests and lockfiles are unchanged. Existing Step 20 installations can keep their dependencies. On a fresh checkout, first run `npm ci` separately inside `server` and `client`. Use your original private configuration. No new environment variable is needed. Do not seed another Admin.

### 3. Verify the server

```powershell
Set-Location -LiteralPath "E:\projects\smart-waste-platform\server"
npm run typecheck
npm run build
npm test
```

For an isolated rerun of the new tests, run `node --import tsx --test tests/operators.test.ts` from the server directory.

### 4. Verify the client

```powershell
Set-Location -LiteralPath "E:\projects\smart-waste-platform\client"
npm run lint
npm run build
```

### 5. Try the workflow locally

Run `npm run dev` in separate terminals inside the server and client folders. Use http://localhost:3000 and the existing Admin login. Use a development database for these checks. Changes made in the browser are saved to the configured database.

1. Open **Operators** at `/admin/operators`. Check that the directory, account counts, search, status filter and sort controls appear. An empty directory is valid.
2. Choose **Add Operator**. Use a unique test email, a name, phone and a temporary password. Share credentials privately with the intended Operator. No email goes out automatically. The Admin stays signed in.
3. In a separate browser profile, sign in using the test Operator. Replace the temporary password. Sign in again with the new password. Confirm that `/operator/dashboard` opens and `/admin/operators` is denied.
4. From the Admin directory, open the test Operator, edit the name or phone and refresh to confirm. Check **Profile photo** only if testing an authenticated Cloudinary upload is intended.
5. Deactivate the test Operator and reload the Operator browser. The old session should fail. Reactivate the account and confirm the new password still works.
6. Only use disposable test accounts for deletion. Try cancelling first. Operators with prior collection history keep their accounts and records. Automated checks create sample history in an isolated database, so no real pickups are needed.

## Implementation decisions

- New Operator credentials use Better Auth password hashing and the same MongoDB user and credential format as the existing Admin setup. The two records are saved together in a transaction. A duplicate email cannot promote an existing Customer.
- Temporary and replacement passwords use 15 to 128 characters. The temporary password has no time-based expiry. Until replacement, the private API only permits identity lookup and password setup for the new Operator. Password replacement signs out every session for that account. Existing Operators are unaffected until an Admin changes their access.
- Admin edits cover name, phone, status and an optional photo. The login email stays read-only. Upload a photo from the account details after creation. JPEG, PNG and WebP files up to 5 MiB are accepted. The server stores the authenticated image reference and issues a five-minute signed download link to the Admin. Old asset removal is best effort. Check server logs for cleanup warnings.
- The directory shows eight Operators per page. Assignment details show five requests per page, grouped counts and the sum of actual item weights in kilograms. Estimates do not contribute. Request reads follow the existing string user ID convention.
- Deactivation removes active sessions. Deletion checks current and historical collection references inside the transaction. An unused account loses its user, credentials and sessions. A used account becomes inactive and keeps the records. When building assignment writes, recheck the active Operator during the write and preserve assignment IDs in history. The assignment workflow is still pending.
- The master checklist has all original checkpoint and scenario IDs. The separate project progress file has been left unchanged at the owner's request.

## API contract

All routes below require a valid bearer token. Directory routes require Admin access.

| Method | Path under /api/v1 | Purpose |
|---|---|---|
| GET, POST | /admin/operators | Search, sort, filter and page the directory, or provision one Operator |
| GET, PATCH, DELETE | /admin/operators/:id | View, edit contact details or remove an unused account |
| PATCH | /admin/operators/:id/status | Set isActive with a boolean |
| PUT, DELETE | /admin/operators/:id/photo | Upload multipart field image or remove a photo |
| POST | /me/first-password | Replace a new Operator's temporary password with a different password |

## Test record

Testing used Node 24.24.0 on Linux, an isolated MongoDB 7.0.28 replica set, synthetic users and Chromium 158. The test environment used a local MongoDB executable with Unix sockets and diagnostics disabled. The Windows test setup is unchanged. No real accounts or credentials were used.

| Coverage | Evidence |
|---|---|
| Builds | Server type check and build, client ESLint and production build passed. |
| Automated tests | 88 total, 86 passed, 0 failed, two existing live Cloudinary tests skipped. All 12 tests in server/tests/operators.test.ts passed. One test deliberately causes a failed credential write to verify transaction rollback. Its server error log is expected. |
| REQ-3.17, REQ-5.3.31–35, REQ-8.29 | Admin registration, anonymous and non-Admin denial, invalid fields, duplicate identity, concurrent creation, rollback, credential replacement and browser validation. Scenarios 5.3/T-12, 5.3/T-13 and 8/T-38. |
| REQ-5.3.03, REQ-5.3.36–39 | Counts and directory scope, search, sorting, filters, pagination, assigned requests and weights. The browser showed six assignments, two completed requests and 3.5 kg from two measured items despite different estimates. Scenarios 5.3/T-14, 5.3/T-15 and 9/T-02. |
| REQ-5.3.40–43 | Contact edits, deactivation, denied login, reactivation, old session rejection, deletion cancellation, unused account removal and retained history. Scenarios 5.3/T-16, 5.3/T-18 and 5.3/T-19. |
| REQ-8.19 | Simulated provider test for upload, signed link, invalid format and deletion. Real Cloudinary upload and display remain open. |
| Browser checks | Guest redirect, Customer and Operator denial, Admin directory at 1440 × 910, 800 × 1000 and 360 × 820, first password change at 375 × 820, and separate browser sessions for Admin and Operator. These were simulated viewports. |

Step 20 was pushed as `ed66a5b`. The owner confirmed live Google login for an existing Customer in Step 20 (REQ-3.11). Step 21 has no Git commit yet. Local Windows confirmation, live Cloudinary testing and the future assignment test 5.3/T-17 remain pending. The full 508-checkpoint acceptance audit remains open.
