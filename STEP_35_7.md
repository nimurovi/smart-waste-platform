# Step 35.7 · Authentication and ownership

Tested application commit [423d9e2](https://github.com/nimurovi/smart-waste-platform/commit/423d9e20ddef5cf61f8a44cd2eafd9836722df75).

| Evidence | Result |
|---|---|
| Eight local test files at 2026-12-29T18:59:28.344Z | Registration, login and logout, Admin setup, access, Operators, requests, payments and dashboard. All 157 tests passed with no skips. |
| Simulated Google registration | A test provider exercised the app's own sign-in, callback, user creation, session and dashboard authorization flow in temporary MongoDB. |
| Live Google registration at 2026-12-29T19:02:20.175Z | Google completed its callback and the new-user destination was reached. The initially empty database contained exactly one active, email-verified Customer and one matching Google account. |
| API permissions and logout | The session and account agreed. The Customer dashboard returned 200. The Admin and Operator dashboards returned 403. The prior API token was rejected after logout with 401. |

## Scope

REQ-3.14 covers the Customer role on public registration. The email tests include attempts to choose each staff role. A separate live Google check is required for this record. A Google identity can already exist outside the test. First registration refers to creation of the SmartWaste account in the empty test database.

Already verified ownership checks cover separate profiles and photos, requests, assigned work, payments, notifications and dashboard totals. The test suite uses simulated external services for payment and image operations. No live payment evidence is inferred. The Google test uses the normal provider with the project's auth configuration in a separate loopback server. It checks the API, without claiming a new visual test of the Next.js pages.

## Repeating the checks

Use Node 24 and the project's installed dependencies. From the server directory, run the following PowerShell commands separately.

```powershell
node --import tsx --import ./tests/offline.mjs --test --test-concurrency=1 tests/registration.test.ts tests/loginLogout.test.ts tests/seedAdmin.test.ts tests/access.test.ts tests/operators.test.ts tests/requests.test.ts tests/payments.test.ts tests/dashboard.test.ts
node --import tsx tests/first-customer.mjs --fixture
```

For an explicitly authorized live check, stop the development backend on port 5000. Run `node --import tsx tests/first-customer.mjs --google` in the server directory. Open the temporary local link in a private window and complete Google sign-in. Close that window after verification. The database is temporary. No Google identifier or credential is needed in this file.
