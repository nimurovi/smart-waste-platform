# Step 28 · Recycling and pickup completion

27 December 2026 · Based on the Step 27A source pushed as `2cd3316e9ec542b97c89149f85051eb793b978d5`. No new dependencies, migration, callback or environment variables are needed.

## Windows installation

Keep the extracted package outside the repository. Check the clean working tree before applying. Stop at the first error.

```powershell
Expand-Archive -LiteralPath "D:\download\downloads are here\Smart-Waste-Step28.zip" -DestinationPath "E:\projects\Smart-Waste-Step28" -ErrorAction Stop
Set-Location -LiteralPath "E:\projects\smart-waste-platform" -ErrorAction Stop
node "E:\projects\Smart-Waste-Step28\apply-step28.mjs" --check
```

After a successful check, stop both development servers. The payment tunnel is unnecessary for an already verified pickup. The installer checks the previous files including the Step 27A hotfix. It accepts CRLF or LF, verifies current content and leaves Git, environment files and the database alone.

```powershell
node "E:\projects\Smart-Waste-Step28\apply-step28.mjs" --apply
if ($LASTEXITCODE -eq 0) { git --no-pager status --short --untracked-files=all }
```

## Automated checks

Run the server checks first.

```powershell
Set-Location -LiteralPath "E:\projects\smart-waste-platform\server" -ErrorAction Stop
npm run typecheck
if ($LASTEXITCODE -eq 0) { npm run build }
if ($LASTEXITCODE -eq 0) { npm test }
```

Then check the client.

```powershell
Set-Location -LiteralPath "E:\projects\smart-waste-platform\client" -ErrorAction Stop
npm run lint
if ($LASTEXITCODE -eq 0) { npm run build }
```

Run `npm run dev` from each directory in its own terminal after the checks.

## Manual acceptance

1. Use the Operator assigned to a paid test pickup. Open [Recycling](http://localhost:3000/operator/recycling). Search by request number, area or material. Check the To process and Completed tabs.
2. Open the pickup and check the actual weight. For a 5 kg test material, try 4 kg recyclable and 2 kg non-recyclable. Review must fail. Change the second input to 1 kg.
3. Select an optional active center. Enter a staff note. Choose **Review material**. Check the split before **Save material**. Each save locks that material. The editor presents the next pending material in order. A zero-weight material still needs confirmation.
4. With several materials, check that **Complete pickup** stays unavailable until the last save. Check that an older tab cannot overwrite a confirmed record.
5. Choose **Complete pickup** and **Confirm and notify**. Verify the request now shows Completed with payment still Paid. The original amount and receipt remain unchanged. The Completed tab should contain this pickup exactly once.
6. As the Customer, open the notification and check the per-material summary, recorded center, totals and timeline. Staff notes must be absent. Open the same request as Admin and verify the results and staff notes.
7. Check an unpaid pickup and a different Operator account. Neither should be able to process this pickup without both verified payment and the assignment.

## Implementation

The Operator queue uses GET /api/v1/operator/recycling with status PAID or COMPLETED, search, sortOrder, limit and page. The assignment detail route supplies the version after checking the receipt. PATCH /api/v1/operator/recycling/:id accepts either process with version, categoryId, recyclableKg, nonRecyclableKg, optional centerId and notes, or complete with version. Weight fields are decimal strings with up to three decimal places. The server calculates in grams and checks the original collected quantity. Stale edits require a refreshed pickup.

Saving one item is final. Staff notes are visible on the assigned Operator and Admin detail pages. Customers see quantities and the saved center name. The shared details endpoint omits internal notes for every role. No manual overrides or payment shortcuts were added.

## Verification record

The final Linux run used Node 24, an isolated MongoDB 7.0.24 replica set and simulated payment provider replies. Server typecheck and build passed. Of 197 tests, 195 passed and two live Cloudinary tests were skipped. Client lint and Next.js production build passed with 28 pages. A local Chromium walkthrough used separate test users and a seeded paid pickup. The Operator processed 3 kg of plastic and 2 kg of glass, yielding 3.75 kg recyclable and 1.25 kg non-recyclable. Customer and Admin summaries agreed. The Customer received the notification without staff notes. Checked desktop and mobile widths of 1300, 1360, 380 and 390 pixels.

| Checkpoints | Evidence |
|---|---|
| REQ-1.06, 5.1.62, 5.2.45–5.2.47, 6.24, 9.08 | Browser queue and role-scoped API tests. The queue excludes mismatched receipts, other Operators and unpaid pickups. Assignment transfer, scheduling and collection access tests passed. |
| REQ-5.2.48–5.2.55, 6.25–6.27, 8.30 | Payment suite tests exact weights, negatives, short and excess totals, extra fields, optional or inactive centers, stored names, staff-only notes, immutable results and zero lines. |
| REQ-5.2.56–5.2.59, 6.28–6.30, 6.51 | Browser confirmation, completion notification and both detail views. API tests exercise concurrency, incomplete processing, receipt preservation and rollback on notification failure. |
| REQ-6.46–6.47 | The requests suite checks the status enum and the sequence from actual submission through approval, scheduling, collection, fee confirmation, simulated sandbox verification, sorting and completion. |
| REQ-5.1.67, 6.20–6.22, 6.32–6.34, 6.37, 6.41, 9.19 | Step 27A on Windows opened the real sandbox. The receipt screenshot showed BDT 500.00 verified. The owner confirmed request status, history, notification and total. Server tests separately reject forged browser results, incorrect transaction values, high risk and mismatched verification. |

The checklist now has 320 verified checkpoints and 188 open. Windows installation and manual acceptance of Step 28 remain pending. Sandbox cancellation, provider-declared failure, retries after those outcomes, and duplicate settlement checks remain open under REQ-6.35, 6.36, 6.44, 6.45 and 9.17. The earlier checkout initialization error was a separate case. Confirmation of payment alone does not establish independent IPN delivery. Zero-fee settlement, live Cloudinary and production payments remain outside this verification.
