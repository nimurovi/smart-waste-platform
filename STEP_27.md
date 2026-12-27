# Step 27 · SSLCommerz sandbox checkout

27 December 2026 · Built from the Step 26 package pushed at `6f596efd5e2ff2160261062cdd087f858dff1a54`.

This package uses the existing Node 24, Express, Next.js and MongoDB replica set dependencies. Start with the offline checks. They require no merchant account. Use a dedicated test database with fictional accounts and pickups. Successful sandbox transactions update the test pickup to PAID. They do not move real funds. Sandbox checkout is disabled when the server runs with `NODE_ENV=production`.

## Windows installation

### 27.1 · Check

Use VS Code PowerShell. Keep the extracted folder outside the repository. Change the download path if needed. Use a fresh destination. Stop at the first error.

```powershell
Expand-Archive -LiteralPath "D:\download\downloads are here\Smart-Waste-Step27.zip" -DestinationPath "E:\projects\Smart-Waste-Step27" -ErrorAction Stop
Set-Location -LiteralPath "E:\projects\smart-waste-platform" -ErrorAction Stop
node "E:\projects\Smart-Waste-Step27\apply-step27.mjs" --check
```

This check is read-only. It checks the Git root and clean working tree, compares the 13 tracked Step 26 files with the previous release, and verifies the source and destination for each planned change. LF and CRLF are accepted. The installer checks file contents instead of requiring a particular Git history. If it reports STOP, preserve your changes and inspect the named file. Keep the ZIP separate from your project.

### 27.2 · Apply after a successful check

Stop the two development servers with Ctrl+C. Run these commands from the project root.

```powershell
Set-Location -LiteralPath "E:\projects\smart-waste-platform" -ErrorAction Stop
node "E:\projects\Smart-Waste-Step27\apply-step27.mjs" --apply
if ($LASTEXITCODE -eq 0) { git --no-pager status --short --untracked-files=all }
```

The installer copies complete new and changed files. It leaves dependencies, ignored environment files and Git history alone. It does not stage, commit or push.

### 27.3 · Server checks

```powershell
Set-Location -LiteralPath "E:\projects\smart-waste-platform\server" -ErrorAction Stop
npm run typecheck
if ($LASTEXITCODE -eq 0) { npm run build }
if ($LASTEXITCODE -eq 0) { npm test }
```

### 27.4 · Client checks

```powershell
Set-Location -LiteralPath "E:\projects\smart-waste-platform\client" -ErrorAction Stop
npm run lint
if ($LASTEXITCODE -eq 0) { npm run build }
```

The client build should include `/dashboard/payments` and `/dashboard/payments/[id]`. The payment-only tests can also be run from the server directory.

```powershell
node --import tsx --import ./tests/offline.mjs --test tests/payments.test.ts
```

The test suite uses simulated responses for the payment gateway. Expected failure cases may log a handled server error. Check the final test summary for failures.

## 27.5 · Connect a sandbox account after offline checks

1. Open the [SSLCommerz sandbox](https://sandbox.sslcommerz.com/) and use the sandbox account option to obtain test merchant credentials. Use only test credentials. Keep the store password out of chat, Git, client code, screenshots and logs.
2. Use a test Express deployment or a controlled HTTPS forwarding service that routes the two callback paths below to the test Express server on port 5000. The provider cannot reach a callback on localhost. Use a trusted HTTPS origin you control. Expose only the callback endpoints if forwarding from a development machine. The browser must be able to reach the configured CLIENT_URL after the return.
3. Add the three entries below to the existing ignored `server/.env` in your editor. Fill the empty values locally. Use the HTTPS origin with no path or query for the third entry. Keep the existing Better Auth settings. Restart the server after changes. The installer never edits this file.

```dotenv
SSLCOMMERZ_SANDBOX_STORE_ID=
SSLCOMMERZ_SANDBOX_STORE_PASSWORD=
SSLCOMMERZ_CALLBACK_ORIGIN=
```

4. Set the sandbox merchant panel IPN listener to the same HTTPS origin followed by `/api/v1/payments/ipn`. The API also supplies this URL at session creation. Permit provider POST requests to that path and to `/api/v1/payments/return/<attemptId>/<outcome>`. The server generates the return URLs for success, failure and cancellation. Never put the store password in a callback URL.
5. Start the client and server with `npm run dev` in separate terminals. Open the local application in the same browser profile used for signing in. Sandbox credentials and a callback origin are required for a hosted checkout. Other application features and the automated tests work without those values.
6. Run the test cases below. Avoid logging outbound verification URLs because SSLCommerz uses merchant credentials in the validation query. Never enable this sandbox integration against a real customer database.

## 27.6 · Sandbox acceptance checks

Use test data for all personal information. Checkout sends the Customer's name, email, phone, pickup address, city, billing postcode, merchant order reference and fee to the hosted gateway. The app accepts a four-digit Bangladesh billing postcode. Enter test payment credentials only on the hosted SSLCommerz sandbox page.

1. Create two scheduled test pickups and complete Step 26 including Confirm fee. Check for Awaiting payment and Unpaid. Use confirmed amounts between ৳10 and ৳500,000 inclusive. A zero fee and amounts outside that range remain unchanged. They cannot enter this checkout.
2. Open the first pickup as its Customer. Check the final fee, enter a test billing postcode and choose Pay now. Compare the amount on the hosted payment page. Verify the request is pending. A second click should reuse the open attempt.
3. Try a failed transaction and a cancelled checkout on the test store. A provider-confirmed failure leaves the request AWAITING_PAYMENT with payment FAILED. A provider-confirmed cancellation records a cancellation reason and resets payment to UNPAID. Both allow retry from the pickup. If the gateway reports a pending or unattempted session, the app keeps that session and offers Check status or Resume checkout.
4. Complete a successful test transaction. Open Payments and check the receipt, amount, method, bank transaction ID, verification time, notification and total paid. Confirm both pickup and payment are PAID. Refresh the result and check the amount was counted once. Pay now must disappear.
5. On the second pickup, test leaving the browser before the return. Check that IPN or Check status reconciles it. A URL labelled success cannot mark the request paid. Check that a second Customer cannot open the first Customer's receipt. Admin and Operator accounts must be denied the Customer payment pages.
6. Keep the test results and any provider status codes. Redact all credentials, session keys, checkout links, personal details and payment data before reporting an issue.

### Pending payments

An interrupted session creation without a saved provider URL can be released by a status check after 90 seconds. This time limit never closes an issued checkout. When a response is unavailable, high risk or inconsistent, the attempt stays pending. Use Check status to retry verification. If a payment may have been made, do not submit another payment. Review the reference through the sandbox merchant panel. There is no automatic release for a disputed charge or a confirmed zero balance.

## Server and data model

- Express loads the owner, final confirmed BDT fee and collection state from MongoDB. The Customer submits only a postcode. The backend uses a random merchant reference per attempt and an integer amount in poisha.
- Hosted checkout, session lookup and order validation use fixed SSLCommerz sandbox endpoints. Return and IPN fields only trigger a lookup. No callback amount, status, card information or supplied validation ID authorizes settlement.
- Express queries the stored session. A successful session must also pass order validation with matching references, amount, currency and bank transaction ID, plus a low-risk response. A query or validation mismatch leaves payment unconfirmed.
- The server saves the attempt result, updates the correct pickup and creates a receipt notification in one transaction. Database indexes limit each pickup to one open attempt and one recorded success. A bank transaction and validation reference cannot be credited twice. Merchant-side checks still require testing with the actual service.
- Payment history is Customer-only, paginated and scoped to the authenticated user. The Customer dashboard counts verified test payments. The result route displays the recorded status regardless of query parameters or the callback path.

| Method and route under /api/v1 | Purpose |
|---|---|
| POST /payments/checkout/:requestId | Open a session with a billing postcode or resume the current one |
| GET /payments?page=1 | Read the signed-in Customer's history |
| GET /payments/:id | Show an attempt or receipt by merchant reference |
| POST /payments/:id/check | Recheck the saved session with the gateway |
| POST /payments/:id/resume | Check status before continuing an existing session |
| POST /payments/ipn | Trigger server reconciliation from a gateway notification |
| POST /payments/return/:id/:outcome | Trigger reconciliation and redirect to the authenticated result page |

## Local evidence and remaining work

Server typecheck, server build, client lint and client production build passed. The client generated 27 pages. The suite ran 184 tests, with 182 passed, zero failed and two live Cloudinary checks skipped. All 17 tests in `server/tests/payments.test.ts` passed against a temporary MongoDB replica set and simulated gateway responses. No payment network was contacted by those tests.

Chromium used separate test accounts and intercepted the external checkout with a local test response. The walkthrough exercised cancellation, failure, pending status, resuming the same checkout, receipt, payment history, notification, dashboard total and ownership restrictions. The checkout and payment result views were checked for horizontal overflow at 360, 810 and 1440 pixels.

| Verified checkpoints | Evidence |
|---|---|
| REQ-5.1.07, 5.1.68–5.1.75 | Scoped payment history, pagination, receipt fields, denied cross-account access and paid-only dashboard total |
| REQ-6.19, 6.23, 6.38–6.40, 8.06 | Pay now, receipt notification, stored attempts, result and pending screens, untrusted success redirects |
| REQ-6.31, 10.15 | SSLCommerz selected as the single gateway |
| REQ-6.42, 6.43, 6.50, 8.31, 9.18 | Duplicate callback handling, failed payments, allowed payment states, checkout input validation and bank reference uniqueness |

REQ-5.1.67, 6.20–6.22, 6.32–6.37, 6.44–6.45, 9.17 and 9.19 remain in progress until real sandbox acceptance. The [requirements checklist](./REQUIREMENTS.md) has 281 of 508 checkpoints verified and 227 remaining, including 75 in progress. All 345 proposed scenario IDs are retained. Windows application and Git push of this release are pending.

### Provider references

- [Hosted checkout and test environment](https://sandbox.sslcommerz.com/docs)
- [IPN callbacks](https://sandbox.sslcommerz.com/doc/v4/ipn.html)
- [Session queries](https://sandbox.sslcommerz.com/doc/v4/order-query.html)
- [Order validation](https://developer.sslcommerz.com/doc/v4/order-validation.html)
