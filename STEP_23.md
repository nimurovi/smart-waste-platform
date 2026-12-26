# Step 23 · Customer pickup requests

26 December 2026 · Built from the Step 22 source. Your last confirmed Git commit was `fb99443b975485155a942ee05209a90f2d70fd25`. This package has no new commit.

## Install on Windows

Use VS Code PowerShell. Keep the ZIP and extracted folder outside your project. The following commands use your previous directories. Adjust the download path if your browser saved the ZIP elsewhere. Leave your dependencies and local environment files in place. This step needs no new packages. As in Step 22, MongoDB must support transactions.

### 1. Check before writing

Extract to a fresh folder. Stop at any error.

```powershell
Expand-Archive -LiteralPath "D:\download\downloads are here\Smart-Waste-Step23.zip" -DestinationPath "E:\projects\Smart-Waste-Step23" -ErrorAction Stop
Set-Location -LiteralPath "E:\projects\smart-waste-platform" -ErrorAction Stop
node "E:\projects\Smart-Waste-Step23\apply-step23.mjs" --check
```

The helper checks the current Git root, commit, clean working tree, file paths and hashes. It accepts Windows line endings. If it reports STOP, preserve your edits and check the reported file. The helper does not change the project in check mode.

### 2. Apply after the check passes

Stop both development servers with Ctrl+C. Keep the extracted folder separate. Do not copy the whole archive over your repository.

```powershell
Set-Location -LiteralPath "E:\projects\smart-waste-platform" -ErrorAction Stop
node "E:\projects\Smart-Waste-Step23\apply-step23.mjs" --apply
if ($LASTEXITCODE -eq 0) { git --no-pager status --short --untracked-files=all }
```

The helper copies complete changed and new files. It leaves your local environment, Git history and dependencies alone. It does not stage, commit or push.

### 3. Check both applications

```powershell
Set-Location -LiteralPath "E:\projects\smart-waste-platform\server" -ErrorAction Stop
npm run typecheck
if ($LASTEXITCODE -eq 0) { npm run build }
if ($LASTEXITCODE -eq 0) { npm test }
```

After the server checks pass, run the client checks.

```powershell
Set-Location -LiteralPath "E:\projects\smart-waste-platform\client" -ErrorAction Stop
npm run lint
if ($LASTEXITCODE -eq 0) { npm run build }
```

### 4. Check a test pickup

Run `npm run dev` in each application folder in separate terminals. Use a test account and test data. A real photo uses your Cloudinary account.

1. As Admin, make sure two categories and one service area are active. In another browser, log in as Customer. Save your phone number under Profile if it is missing.
2. Open Request pickup. Select two categories. Give each a different estimated weight. Add an optional description and a test photo you own. Choose an address, service area, future date and time.
3. Verify each weight, price and line total. Use Back to edit a field, review again and submit once. Record the request number. The initial statuses should be REQUESTED and UNPAID.
4. Refresh Admin overview and open the request. In My requests, search for the number, change the sort order and open View details. Check the uploaded photo. An expired photo link can be renewed by refreshing the details page.
5. Choose Cancel pickup and then Keep pickup. Open it again and confirm cancellation. Check the timeline and Cancelled filter. A different Customer should get Page not found when opening the details link.

## Implementation and evidence

The five steps are categories, estimates, pickup location and time, review, and confirmation. The new pages are `/dashboard/request-pickup`, `/dashboard/requests` and `/dashboard/requests/[id]`. The dashboard still supports the existing Admin and Operator views.

| Area | Evidence |
|---|---|
| REQ-1.13, REQ-4.09–4.11 and REQ-4.46 | Used the home and category actions in Chromium. Guests reached login. Customers opened the form. |
| REQ-5.1.11–5.1.17, 5.1.19–5.1.31, REQ-5.3.29, 5.3.53 and REQ-6.01–6.02 | Checked active options, separate weights, optional fields, Back, future time selection, a service area, an address and a two-item review. The API rejected invalid items, expired dates, unavailable options and stale prices. |
| REQ-5.1.32–5.1.42 and REQ-6.03–6.06 | Verified stored Customer, category, area and price snapshots, initial statuses, receipt, Admin visibility, access restrictions and simultaneous retries. A test price change preserved earlier records. Customer requests cannot set prices, ownership, actual weights, assignment or approval. |
| REQ-5.1.43–5.1.52, 5.1.54, 5.1.57, 5.1.59–5.1.60 and 5.1.63–5.1.66 | Checked history, number search, status filter, date order, pagination, detail pages, ownership and the submission and cancellation timeline. Verified the three eligible statuses and conflicting cancellation attempts through HTTP. |
| REQ-5.1.18, 5.1.53, 5.1.55–5.1.56, 5.1.58 and 5.1.61–5.1.62 | Seeded records cover the display of actual weight, schedule, Operator, final fee, collection notes and recycling totals. Actual Operator entry and downstream workflows are pending. |
| REQ-8.20, 8.22–8.23 and 8.26 | Checked requests with and without photos, file signatures, size, category binding, failed upload cleanup and invalid submissions. Live waste photo delivery is pending. |

The server passed typecheck and build. The complete automated run had 123 tests, 121 passed, zero failed and two skipped. All 19 tests in `server/tests/requests.test.ts` passed. The existing catalog fixtures now have distinct request numbers to satisfy the new unique index. The two skipped tests use live Cloudinary for category and collection proof images. The local tests used Better Auth, a temporary MongoDB replica set and simulated Cloudinary storage.

Client lint and production build passed. Chromium ran against the production build and a temporary API. At widths of 360, 870 and 1430 pixels the five steps, details, cancellation result and history had no horizontal page overflow. The test harness used temporary accounts and simulated image storage. Windows installation and live photo upload and retrieval remain unverified.

## API and choices for this step

- The API under `/api/v1/requests` adds GET `/options`, POST `/estimate`, POST at the base path and PATCH `/:id/cancel`. GET at the base path and GET `/:id` keep role and ownership checks. Only Customers can submit or use this cancellation endpoint.
- A pickup accepts 1 to 50 distinct categories. Enter positive kg values with up to five whole digits and three decimal places. The server uses integer grams and poisha. It rounds each line to the nearest poisha, rounding ties up. The test example uses 2.005 kg at ৳7.00 and 0.100 kg at ৳12.05 for a total of ৳15.25.
- Preferred slots are 8 am–noon, noon–4 pm and 4–7 pm in Dhaka. A slot must start in the future. These are preferences until an Operator confirms.
- Photos are optional. Use JPEG, PNG or WebP up to 5 MiB each, one per selected category, up to 10 per request. Private links expire after five minutes.
- Submission checks the current catalog again inside a transaction. An unchanged retry from the same review uses the same submission ID. If you leave the page after an interrupted submission, check My requests before starting over.
- Customer cancellation requires REQUESTED, APPROVED or SCHEDULED and neither a collection start nor a collection timestamp. The future Operator workflow must set `collectionStartedAt` atomically before collection proceeds. This keeps the existing status names.
- Admin approval, assignment, rejection and cancellation, notifications, Operator scheduling and collection, payment and processing are separate steps. No final fee or payment is generated at submission.
