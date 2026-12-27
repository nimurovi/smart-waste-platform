# Step 26 · Collection and final fees

26 December 2026 · Prepared from the Step 25 source package. The owner confirmed the Step 25 push at `def43fffadd4bb0f218faa812b5a315f319d738b`. The update uses the existing dependencies, authenticated Cloudinary storage and MongoDB replica set. No new environment variables are needed.

## Windows installation

### 26.1 · Check

Use VS Code PowerShell. Keep the extracted folder outside the repository. Change the download path if needed. Use a fresh destination. Stop at the first error.

```powershell
Expand-Archive -LiteralPath "D:\download\downloads are here\Smart-Waste-Step26.zip" -DestinationPath "E:\projects\Smart-Waste-Step26" -ErrorAction Stop
Set-Location -LiteralPath "E:\projects\smart-waste-platform" -ErrorAction Stop
node "E:\projects\Smart-Waste-Step26\apply-step26.mjs" --check
```

This check is read-only. It checks the Git root and clean working tree, compares the 18 tracked Step 25 files with the previous release, and verifies the source and destination for each planned change. LF and CRLF are accepted. The installer checks file contents instead of requiring a particular Git history. If it reports STOP, preserve your changes and inspect the named file. Keep the ZIP separate from your project.

### 26.2 · Apply after a successful check

Stop the two development servers with Ctrl+C. Run these commands from the project root.

```powershell
Set-Location -LiteralPath "E:\projects\smart-waste-platform" -ErrorAction Stop
node "E:\projects\Smart-Waste-Step26\apply-step26.mjs" --apply
if ($LASTEXITCODE -eq 0) { git --no-pager status --short --untracked-files=all }
```

The installer copies complete new and changed files. It leaves dependencies, ignored environment files and Git history alone. It does not stage, commit or push.

### 26.3 · Server checks

```powershell
Set-Location -LiteralPath "E:\projects\smart-waste-platform\server" -ErrorAction Stop
npm run typecheck
if ($LASTEXITCODE -eq 0) { npm run build }
if ($LASTEXITCODE -eq 0) { npm test }
```

### 26.4 · Client checks

```powershell
Set-Location -LiteralPath "E:\projects\smart-waste-platform\client" -ErrorAction Stop
npm run lint
if ($LASTEXITCODE -eq 0) { npm run build }
```

This update extends the existing routes. The build should include both `/operator/requests` and `/operator/requests/[id]`.

### 26.5 · Browser verification on Windows

Use separate browser profiles for an active Customer, an Admin and the assigned Operator. Run `npm run dev` in the server and client folders in separate terminals. Use test pickups because collection start and recording change their state permanently.

1. Use an existing scheduled test pickup or have the Customer submit one, the Admin approve and assign it, and the Operator schedule it. For a reproducible example, use two test materials priced at ৳10 and ৳20 per kg. Estimates of 2 and 3 kg should total ৳80.
2. In Operator → Assigned requests, open the pickup. Choose Start collection and Go back. The Customer should still see Cancel pickup. Start again and confirm at pickup time. The request stays Scheduled and displays Collection in progress. Refresh the Customer and Admin pages and check that cancellation, reassignment and rejection are closed.
3. Enter 0 for both materials and try Review weights. The form should require a positive total. Then enter 1.5 kg for the first and 4 kg for the second. Add optional notes the Customer can see. Leave the proof blank on the first test.
4. Review the weights, go back and check the form kept the values. Choose Review weights and Save collection. Check Collected, Unpaid, the collection time, notes, original estimates and calculated lines of ৳15 and ৳80. The calculated fee should be ৳95. The materials keep their original prices after later catalog changes.
5. As the Customer, check the collection notice and open the pickup. Verify that the estimate is still ৳80 and the calculated amount is ৳95. As the Operator, use Confirm fee and Confirm and notify. The request moves to Awaiting payment. The payment status stays Unpaid.
6. Refresh the Customer dashboard, open notifications and follow View pickup. Check the confirmed fee and timeline. Reload the Operator view. The form should be gone. Keep this request for checkout testing in the next step.
7. To verify real proof hosting with a configured test Cloudinary account, use a second test pickup and an image you own. A JPEG, PNG or WebP up to 5 MiB is accepted. Confirm the image opens through View collection proof on authorized details. A different Customer or unassigned Operator should have no access to the pickup. Refresh details to renew an expired link.

## Collection rules and implementation choices

- The assigned Operator explicitly starts work on arrival. The confirmed schedule is displayed for reference. There is no automatic start or time gate. The server timestamps the start, collection and fee confirmation. Dates in the UI use Dhaka time.
- Record one actual kg value for each originally selected category. Up to five whole digits and three decimal places are accepted. A measured zero is allowed for a missing category, but the total must be positive. Missing, repeated, negative and unrelated entries are rejected. The Customer estimate stays intact.
- The server multiplies integer grams by the original price in poisha per kg and divides by 1,000. Each line rounds to the nearest poisha with ties rounded up. The sum of the rounded lines is the final fee. A zero fee remains unpaid. Settlement of zero balances needs a decision in the payment step.
- Recording locks measurements. Fee confirmation is separate and takes no amount or price input. It makes the fee visible as confirmed and notifies the Customer. Payment processing, verified payment and recycling remain outside this step.
- Notes are optional, limited to 600 characters and visible to the Customer. Proof is optional. The owner, assigned Operator and Admins can request a five-minute signed proof link. Anyone who receives that link can use it until expiry. Avoid sharing links and use non-sensitive test data.
- The server stores proof in authenticated Cloudinary storage. File size, MIME type and header are checked before upload. If an associated database write fails, the service checks whether the image was saved and attempts to remove any unused upload. Failed cleanup requires provider review.

## Operator API

Use `PATCH /api/v1/operator/requests/:id/collection` with the current version from `collectionOptions` on the assigned pickup detail. Each successful command increments the version. The server checks the assignment, version, request state and unpaid status in a MongoDB transaction. The history and applicable Customer notification are written in that transaction.

| Action | Accepted input | Result |
|---|---|---|
| `start` | `action`, `version` | Records collection start while retaining SCHEDULED |
| `record` | `action`, `version`, `items` containing `categoryId` and decimal string `actualKg`, optional `notes` | Saves weights, time and calculated fee, sets COLLECTED and notifies Customer |
| `confirm` | `action`, `version` | Sets AWAITING_PAYMENT and notifies Customer of the fee |

Send JSON for all three actions without a file. For a proof, send the record command as a JSON string under `payload` and one file under `image` using multipart form data.

## Test record

The local server typecheck and build passed. The test suite ran 167 tests, with 165 passed, zero failed and two live Cloudinary tests skipped. The 15 new tests in `server/tests/requests.test.ts` ran against an isolated MongoDB replica set. Client ESLint and the production build passed with all 25 pages generated.

Chromium used separate accounts and a scheduled test pickup. The walkthrough covered start, cancellation lock, closed Admin review, invalid zero total, entering two weights, proof upload through a simulated provider, notes, fee review, confirmation, Customer notification and Admin visibility. The Operator and Customer screens were checked for horizontal overflow at 360, 810 and 1440 pixels.

| Requirements | Evidence |
|---|---|
| REQ-5.1.18, 5.1.53, 5.1.58, 5.1.61 | The Customer detail retained the estimate, showed both measured quantities, notes, the calculated fee and confirmed total. |
| REQ-5.2.31, 5.2.33–5.2.35, 6.13, 6.15, 9.20 | The API saved one value per selected material and a server timestamp. Tests covered wrong roles, other assignments, invalid weights, missing lines, stale forms and racing changes. |
| REQ-5.2.36–5.2.44, 6.16–6.18 | Historical rate tests, rounded line totals, blocked price and amount overrides, status changes, Customer notifications and transaction rollback passed. |
| REQ-5.2.32, 6.14, 8.21 | Optional proof, protected links, rejection of invalid files and cleanup were tested using simulated storage. These three remain in progress pending live verification. |

The [checklist](./REQUIREMENTS.md) preserves all 508 requirement IDs and 345 proposed test IDs. Step 26 adds 23 verified checkpoints. The total is 259 verified and 249 remaining, including 61 in progress. Windows application, verification, commit and push remain pending.
